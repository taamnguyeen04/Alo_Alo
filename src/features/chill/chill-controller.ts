import type { AssistantReply, RoomController, UserTurn } from '@/features/voice/engine/types';
import type { ChillSummary, ChillTopic } from './schemas';

interface HistoryMsg {
  role: 'user' | 'assistant';
  content: string;
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

async function* readTextStream(res: Response): AsyncIterable<string> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    if (chunk) yield chunk;
  }
}

export class ChillController implements RoomController {
  private sessionId: string | null = null;
  private topic: ChillTopic;
  private history: HistoryMsg[] = [];
  private keepRecordings: boolean;
  private onSummaryReady?: (summary: ChillSummary, sessionId: string) => void;

  constructor(opts: {
    topic: ChillTopic;
    keepRecordings?: boolean;
    onSummaryReady?: (summary: ChillSummary, sessionId: string) => void;
  }) {
    this.topic = opts.topic;
    this.keepRecordings = opts.keepRecordings ?? false;
    this.onSummaryReady = opts.onSummaryReady;
  }

  setTopic(topic: ChillTopic): void {
    this.topic = topic;
  }

  getSessionId(): string | null {
    return this.sessionId;
  }

  private async saveTurn(params: {
    role: 'user' | 'assistant';
    text: string;
    metrics?: UserTurn['metrics'];
    audio?: Blob;
  }): Promise<void> {
    if (!this.sessionId || !params.text.trim()) return;
    let audioBase64: string | undefined;
    if (this.keepRecordings && params.audio) {
      audioBase64 = await blobToBase64(params.audio).catch(() => undefined);
    }
    await fetch(`/api/sessions/${this.sessionId}/turns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: params.role,
        text: params.text.trim(),
        metrics: params.metrics,
        audioBase64
      })
    }).catch(() => undefined);
  }

  async start(): Promise<AssistantReply> {
    this.history = [];
    const createRes = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room: 'chill',
        title: this.topic.title,
        config: { topicId: this.topic.id, topicTitle: this.topic.title }
      })
    });
    if (createRes.ok) {
      const created = (await createRes.json()) as { id: string };
      this.sessionId = created.id;
    }

    const opener = this.topic.starter;
    this.history.push({ role: 'assistant', content: opener });
    void this.saveTurn({ role: 'assistant', text: opener });

    return {
      text: opener,
      listenMode: 'turn',
      ui: { sessionId: this.sessionId, topic: this.topic.title }
    };
  }

  async onUserTurn(turn: UserTurn): Promise<AssistantReply> {
    this.history.push({ role: 'user', content: turn.text });
    void this.saveTurn({
      role: 'user',
      text: turn.text,
      metrics: turn.metrics,
      audio: turn.audio
    });

    const res = await fetch('/api/rooms/chill/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: this.topic.title,
        messages: this.history.slice(-16)
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      throw new Error(errData?.error?.message || `Chill reply failed (${res.status})`);
    }

    const limitReached = res.headers.get('X-Alo-Limit-Reached') === '1';

    const saveAssistant = (text: string) => {
      this.history.push({ role: 'assistant', content: text });
      void this.saveTurn({ role: 'assistant', text });
    };

    async function* trackedStream(): AsyncIterable<string> {
      let full = '';
      for await (const chunk of readTextStream(res)) {
        full += chunk;
        yield chunk;
      }
      if (full.trim()) {
        saveAssistant(full.trim());
      }
    }

    return {
      text: trackedStream(),
      listenMode: limitReached ? 'none' : 'turn',
      endSession: limitReached,
      ui: { limitReached }
    };
  }

  async onProactiveIdle(): Promise<AssistantReply | null> {
    if (!this.sessionId) return null;
    const res = await fetch('/api/rooms/chill/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: this.topic.title,
        proactive: true,
        messages: this.history.slice(-10)
      })
    });
    if (!res.ok) return null;

    const saveAssistant = (text: string) => {
      this.history.push({ role: 'assistant', content: text });
      void this.saveTurn({ role: 'assistant', text });
    };

    async function* trackedStream(): AsyncIterable<string> {
      let full = '';
      for await (const chunk of readTextStream(res)) {
        full += chunk;
        yield chunk;
      }
      if (full.trim()) {
        saveAssistant(full.trim());
      }
    }

    return {
      text: trackedStream(),
      listenMode: 'turn'
    };
  }

  async finish(): Promise<{ sessionId: string }> {
    const id = this.sessionId;
    if (!id) return { sessionId: '' };

    const res = await fetch('/api/rooms/chill/summary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: id })
    });
    if (res.ok) {
      const payload = (await res.json()) as { summary: ChillSummary; sessionId: string };
      this.onSummaryReady?.(payload.summary, id);
    }
    return { sessionId: id };
  }
}
