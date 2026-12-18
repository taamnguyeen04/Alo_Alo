import type {
  AssistantReply,
  RoomController,
  TimerEventKind,
  UserTurn
} from '@/features/voice/engine/types';
import { blobToBase64 } from '@/features/voice/lib/wav';
import type { IeltsCueCard, IeltsPart3TurnDecision, IeltsTestScript } from './schemas';

export type IeltsPhase =
  | 'idle'
  | 'intro-name'
  | 'part1'
  | 'part2-prep'
  | 'part2-speak'
  | 'part2-roundoff'
  | 'part3'
  | 'finished';

export interface IeltsUiState {
  phase: IeltsPhase;
  partLabel: string;
  topicLabel: string;
  cueCard: IeltsCueCard | null;
  questionText: string;
}

interface Part1FlatQuestion {
  topic: string;
  question: string;
  isNewTopic: boolean;
}

const PART1_MAX_MS = 5 * 60 * 1000;
const PART2_PREP_MS = 60 * 1000;
const PART2_SPEAK_MS = 120 * 1000;
const PART3_MAX_MS = 5 * 60 * 1000;

export class IeltsController implements RoomController {
  private sessionId: string;
  private script: IeltsTestScript;
  private phase: IeltsPhase = 'idle';
  private p1Questions: Part1FlatQuestion[] = [];
  private p1Idx = 0;
  private p1StartedAt = 0;
  private p2RoundIdx = 0;
  private p3Questions: string[] = [];
  private p3Idx = 0;
  private p3FollowUpUsed = false;
  private p3StartedAt = 0;
  private keepRecordings = false;
  private finished = false;

  constructor(params: { sessionId: string; script: IeltsTestScript; keepRecordings?: boolean }) {
    this.sessionId = params.sessionId;
    this.script = params.script;
    this.keepRecordings = params.keepRecordings ?? false;

    for (const topic of this.script.part1Topics) {
      topic.questions.forEach((q, qIdx) => {
        this.p1Questions.push({
          topic: topic.topic,
          question: q,
          isNewTopic: qIdx === 0
        });
      });
    }

    for (const block of this.script.part23.part3) {
      for (const q of block.questions) {
        this.p3Questions.push(q);
      }
    }
  }

  private getCurrentPartTag(): 'p1' | 'p2' | 'p3' {
    if (
      this.phase === 'part2-prep' ||
      this.phase === 'part2-speak' ||
      this.phase === 'part2-roundoff'
    ) {
      return 'p2';
    }
    if (this.phase === 'part3') return 'p3';
    return 'p1';
  }

  private buildUi(questionText: string, topicLabel = ''): Record<string, unknown> {
    const partLabel =
      this.phase === 'part1' || this.phase === 'intro-name'
        ? 'Part 1'
        : this.phase.startsWith('part2')
          ? 'Part 2'
          : this.phase === 'part3'
            ? 'Part 3'
            : 'Completed';

    const state: IeltsUiState = {
      phase: this.phase,
      partLabel,
      topicLabel,
      cueCard: this.phase.startsWith('part2') ? this.script.part23.cueCard : null,
      questionText
    };
    return state as unknown as Record<string, unknown>;
  }

  setKeepRecordings(enabled: boolean): void {
    this.keepRecordings = enabled;
  }

  private async saveTurn(params: {
    role: 'user' | 'assistant';
    text: string;
    part: 'p1' | 'p2' | 'p3';
    metrics?: UserTurn['metrics'];
    audio?: Blob;
  }): Promise<void> {
    if (!params.text.trim()) return;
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
        part: params.part,
        metrics: params.metrics,
        audioBase64
      })
    }).catch(() => undefined);
  }

  private enterPart2Prep(): AssistantReply {
    this.phase = 'part2-prep';
    const text = this.script.examiner.part2Intro;
    void this.saveTurn({ role: 'assistant', text, part: 'p2' });
    return {
      text,
      listenMode: 'none',
      timerMs: PART2_PREP_MS,
      ttsCacheKey: 'ielts-examiner-part2-intro',
      ui: this.buildUi(this.script.part23.cueCard.title, '1-minute preparation')
    };
  }

  private enterPart3(): AssistantReply {
    this.phase = 'part3';
    this.p3StartedAt = Date.now();
    this.p3Idx = 0;
    this.p3FollowUpUsed = false;
    const firstQ = this.p3Questions[0];
    if (!firstQ) return this.endTest();

    const text = `${this.script.examiner.part3Intro} ${firstQ}`;
    void this.saveTurn({ role: 'assistant', text, part: 'p3' });
    return {
      text,
      listenMode: 'turn',
      ui: this.buildUi(firstQ, this.script.part23.part3[0]?.theme ?? 'Discussion')
    };
  }

  private endTest(): AssistantReply {
    this.phase = 'finished';
    const text = this.script.examiner.ending;
    void this.saveTurn({ role: 'assistant', text, part: this.getCurrentPartTag() });
    return {
      text,
      listenMode: 'none',
      endSession: true,
      ttsCacheKey: 'ielts-examiner-ending',
      ui: this.buildUi('Test complete', 'Finished')
    };
  }

  async start(): Promise<AssistantReply> {
    if (this.script.mode === 'part2') {
      return this.enterPart2Prep();
    }
    if (this.script.mode === 'part3') {
      return this.enterPart3();
    }

    this.phase = 'intro-name';
    const text = `${this.script.examiner.intro} ${this.script.examiner.askName}`;
    void this.saveTurn({ role: 'assistant', text, part: 'p1' });
    return {
      text,
      listenMode: 'turn',
      ttsCacheKey: 'ielts-examiner-intro',
      ui: this.buildUi(this.script.examiner.askName, 'Introduction')
    };
  }

  async onTimer(event: TimerEventKind): Promise<AssistantReply> {
    if (event === 'prep-ended' && this.phase === 'part2-prep') {
      this.phase = 'part2-speak';
      const text = this.script.examiner.part2SpeakNow;
      void this.saveTurn({ role: 'assistant', text, part: 'p2' });
      return {
        text,
        listenMode: 'long-turn',
        timerMs: PART2_SPEAK_MS,
        ttsCacheKey: 'ielts-examiner-part2-speak',
        ui: this.buildUi(this.script.part23.cueCard.title, 'Long Turn (up to 2:00)')
      };
    }

    // speak-ended when user produced no speech at all
    if (event === 'speak-ended' && this.phase === 'part2-speak') {
      return this.moveToPart2RoundOff();
    }

    return this.endTest();
  }

  private moveToPart2RoundOff(): AssistantReply {
    const roundQs = this.script.part23.roundingOff;
    if (roundQs.length > 0) {
      this.phase = 'part2-roundoff';
      this.p2RoundIdx = 0;
      const q = roundQs[0]!;
      const text = `${this.script.examiner.part2Stop} ${q}`;
      void this.saveTurn({ role: 'assistant', text, part: 'p2' });
      return {
        text,
        listenMode: 'turn',
        ui: this.buildUi(q, 'Rounding-off question')
      };
    }

    if (this.script.mode === 'part2') {
      return this.endTest();
    }
    return this.enterPart3();
  }

  async onUserTurn(turn: UserTurn): Promise<AssistantReply> {
    const partTag = this.getCurrentPartTag();
    void this.saveTurn({
      role: 'user',
      text: turn.text,
      part: partTag,
      metrics: turn.metrics,
      audio: turn.audio
    });

    if (this.phase === 'intro-name') {
      this.phase = 'part1';
      this.p1StartedAt = Date.now();
      this.p1Idx = 0;
      const first = this.p1Questions[0];
      if (!first) return this.script.mode === 'part1' ? this.endTest() : this.enterPart2Prep();

      const text = `${this.script.examiner.part1Start} ${first.question}`;
      void this.saveTurn({ role: 'assistant', text, part: 'p1' });
      return {
        text,
        listenMode: 'turn',
        ui: this.buildUi(first.question, first.topic)
      };
    }

    if (this.phase === 'part1') {
      this.p1Idx += 1;
      const p1Elapsed = Date.now() - this.p1StartedAt;
      const next = this.p1Questions[this.p1Idx];

      if (!next || p1Elapsed >= PART1_MAX_MS) {
        return this.script.mode === 'part1' ? this.endTest() : this.enterPart2Prep();
      }

      const prefix = next.isNewTopic
        ? `${this.script.examiner.part1Transition} ${next.topic.toLowerCase()}. `
        : '';
      const text = `${prefix}${next.question}`;
      void this.saveTurn({ role: 'assistant', text, part: 'p1' });
      return {
        text,
        listenMode: 'turn',
        ui: this.buildUi(next.question, next.topic)
      };
    }

    if (this.phase === 'part2-speak') {
      return this.moveToPart2RoundOff();
    }

    if (this.phase === 'part2-roundoff') {
      this.p2RoundIdx += 1;
      const nextRound = this.script.part23.roundingOff[this.p2RoundIdx];
      if (nextRound) {
        void this.saveTurn({ role: 'assistant', text: nextRound, part: 'p2' });
        return {
          text: nextRound,
          listenMode: 'turn',
          ui: this.buildUi(nextRound, 'Rounding-off question')
        };
      }
      return this.script.mode === 'part2' ? this.endTest() : this.enterPart3();
    }

    if (this.phase === 'part3') {
      const currentQ = this.p3Questions[this.p3Idx] ?? '';
      const remainingSeconds = (PART3_MAX_MS - (Date.now() - this.p3StartedAt)) / 1000;

      if (remainingSeconds <= 15) {
        return this.endTest();
      }

      try {
        const res = await fetch('/api/rooms/ielts/turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: currentQ,
            answer: turn.text,
            followUpUsed: this.p3FollowUpUsed,
            remainingSeconds
          })
        });
        if (res.ok) {
          const { decision } = (await res.json()) as { decision: IeltsPart3TurnDecision };
          if (decision.action === 'follow_up' && !this.p3FollowUpUsed && decision.say.trim()) {
            this.p3FollowUpUsed = true;
            void this.saveTurn({ role: 'assistant', text: decision.say, part: 'p3' });
            return {
              text: decision.say,
              listenMode: 'turn',
              ui: this.buildUi(decision.say, 'Part 3 follow-up')
            };
          }
        }
      } catch {
        // Fallback to scripted next Part 3 question seamlessly.
      }

      this.p3Idx += 1;
      this.p3FollowUpUsed = false;
      const nextP3 = this.p3Questions[this.p3Idx];
      if (!nextP3 || Date.now() - this.p3StartedAt >= PART3_MAX_MS) {
        return this.endTest();
      }
      void this.saveTurn({ role: 'assistant', text: nextP3, part: 'p3' });
      return {
        text: nextP3,
        listenMode: 'turn',
        ui: this.buildUi(nextP3, this.script.part23.part3[0]?.theme ?? 'Discussion')
      };
    }

    return this.endTest();
  }

  async finish(): Promise<{ sessionId: string }> {
    if (this.finished) return { sessionId: this.sessionId };
    this.finished = true;

    const res = await fetch('/api/rooms/ielts/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: this.sessionId })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw new Error(err?.error?.message || 'Failed to evaluate IELTS Speaking test');
    }
    return { sessionId: this.sessionId };
  }
}
