import type { AssistantReply, RoomController, UserTurn } from './types';

interface EchoMsg {
  role: 'user' | 'assistant';
  content: string;
}

async function* streamResponseText(res: Response): AsyncIterable<string> {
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

export class EchoController implements RoomController {
  private history: EchoMsg[] = [];

  async start(): Promise<AssistantReply> {
    const greeting =
      'Hey! Voice Engine is live. Say anything in English and I will reply hands-free.';
    this.history = [{ role: 'assistant', content: greeting }];
    return {
      text: greeting,
      listenMode: 'turn'
    };
  }

  async onUserTurn(turn: UserTurn): Promise<AssistantReply> {
    this.history.push({ role: 'user', content: turn.text });
    const recent = this.history.slice(-14);

    const res = await fetch('/api/rooms/echo/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: recent })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      throw new Error(errData?.error?.message || `Echo request failed (${res.status})`);
    }

    const historyRef = this.history;
    async function* trackedStream(): AsyncIterable<string> {
      let full = '';
      for await (const chunk of streamResponseText(res)) {
        full += chunk;
        yield chunk;
      }
      if (full.trim()) {
        historyRef.push({ role: 'assistant', content: full.trim() });
      }
    }

    return {
      text: trackedStream(),
      listenMode: 'turn'
    };
  }

  async finish(): Promise<{ sessionId: string }> {
    return { sessionId: 'echo-lab' };
  }
}
