import type {
  AssistantReply,
  RoomCommandKind,
  RoomController,
  UserTurn
} from '@/features/voice/engine/types';
import { blobToBase64 } from '@/features/voice/lib/wav';
import {
  getMaxFollowUps,
  type InterviewConfig,
  type InterviewQuestion,
  type QuestionPlan,
  type TurnDecision
} from './schemas';

export interface InterviewUiState {
  questionIndex: number;
  totalQuestions: number;
  currentQuestion: InterviewQuestion | null;
  followUpsUsed: number;
  maxFollowUps: number;
  slowerActive: boolean;
}

export class InterviewController implements RoomController {
  private sessionId: string;
  private config: InterviewConfig;
  private plan: QuestionPlan;
  private index = 0;
  private followUpsUsed = 0;
  private currentAnswers: string[] = [];
  private nextTtsSpeed: number | undefined;
  private keepRecordings = false;
  private finished = false;

  constructor(params: {
    sessionId: string;
    config: InterviewConfig;
    plan: QuestionPlan;
    keepRecordings?: boolean;
  }) {
    this.sessionId = params.sessionId;
    this.config = params.config;
    this.plan = params.plan;
    this.keepRecordings = params.keepRecordings ?? false;
  }

  setKeepRecordings(enabled: boolean): void {
    this.keepRecordings = enabled;
  }

  private get currentQuestion(): InterviewQuestion | null {
    return this.plan.questions[this.index] ?? null;
  }

  private get maxFollowUps(): number {
    return getMaxFollowUps(this.config.strictness);
  }

  private buildUi(): Record<string, unknown> {
    const state: InterviewUiState = {
      questionIndex: this.index,
      totalQuestions: this.plan.questions.length,
      currentQuestion: this.currentQuestion,
      followUpsUsed: this.followUpsUsed,
      maxFollowUps: this.maxFollowUps,
      slowerActive: Boolean(this.nextTtsSpeed && this.nextTtsSpeed < 1)
    };
    return state as unknown as Record<string, unknown>;
  }

  private async saveTurn(params: {
    role: 'user' | 'assistant';
    text: string;
    part: string;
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

  private consumeSpeed(): number | undefined {
    const speed = this.nextTtsSpeed;
    this.nextTtsSpeed = undefined;
    return speed;
  }

  async start(): Promise<AssistantReply> {
    this.index = 0;
    this.followUpsUsed = 0;
    this.currentAnswers = [];
    const first = this.currentQuestion;
    if (!first) {
      return {
        text: 'No questions were generated for this interview.',
        listenMode: 'none',
        endSession: true
      };
    }

    const intro = `Welcome to your ${this.config.level} AI technical interview. We have ${this.plan.questions.length} questions today. Question 1: ${first.question}`;
    void this.saveTurn({ role: 'assistant', text: intro, part: first.id });

    return {
      text: intro,
      listenMode: 'turn',
      ttsSpeed: this.consumeSpeed(),
      ui: this.buildUi()
    };
  }

  private advanceToNextQuestion(ackText: string): AssistantReply {
    this.index += 1;
    this.followUpsUsed = 0;
    this.currentAnswers = [];
    const next = this.currentQuestion;

    if (!next) {
      const closing =
        ackText.trim() ||
        'Thank you for your answers today. That concludes our technical interview.';
      void this.saveTurn({ role: 'assistant', text: closing, part: 'wrap_up' });
      return {
        text: closing,
        listenMode: 'none',
        ttsSpeed: this.consumeSpeed(),
        endSession: true,
        ui: this.buildUi()
      };
    }

    const prefix = ackText.trim() ? `${ackText.trim()} ` : '';
    const spoken = `${prefix}Question ${this.index + 1}: ${next.question}`;
    void this.saveTurn({ role: 'assistant', text: spoken, part: next.id });

    return {
      text: spoken,
      listenMode: 'turn',
      ttsSpeed: this.consumeSpeed(),
      ui: this.buildUi()
    };
  }

  async onUserTurn(turn: UserTurn): Promise<AssistantReply> {
    const q = this.currentQuestion;
    if (!q) {
      return { text: 'Interview complete.', listenMode: 'none', endSession: true };
    }

    this.currentAnswers.push(turn.text);
    void this.saveTurn({
      role: 'user',
      text: turn.text,
      part: q.id,
      metrics: turn.metrics,
      audio: turn.audio
    });

    const isLastQuestion = this.index >= this.plan.questions.length - 1;
    const res = await fetch('/api/rooms/interview/turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: q,
        answers: this.currentAnswers,
        followUpsUsed: this.followUpsUsed,
        maxFollowUps: this.maxFollowUps,
        strictness: this.config.strictness,
        isLastQuestion
      })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw new Error(err?.error?.message || `Interview turn failed (${res.status})`);
    }

    const { decision } = (await res.json()) as { decision: TurnDecision };

    if (decision.action === 'wrap_up' || (decision.action === 'next_question' && isLastQuestion)) {
      const closing =
        decision.say.trim() || 'Thank you, that wraps up all the questions in this interview.';
      void this.saveTurn({ role: 'assistant', text: closing, part: q.id });
      this.index = this.plan.questions.length;
      return {
        text: closing,
        listenMode: 'none',
        ttsSpeed: this.consumeSpeed(),
        endSession: true,
        ui: this.buildUi()
      };
    }

    if (decision.action === 'next_question' || this.followUpsUsed >= this.maxFollowUps) {
      return this.advanceToNextQuestion(decision.say);
    }

    if (decision.action === 'follow_up') {
      this.followUpsUsed += 1;
    }

    void this.saveTurn({ role: 'assistant', text: decision.say, part: q.id });
    return {
      text: decision.say,
      listenMode: 'turn',
      ttsSpeed: this.consumeSpeed(),
      ui: this.buildUi()
    };
  }

  async onCommand(cmd: RoomCommandKind): Promise<AssistantReply> {
    const q = this.currentQuestion;
    if (!q) {
      return { text: 'Interview complete.', listenMode: 'none', endSession: true };
    }

    if (cmd === 'repeat') {
      return {
        text: q.question,
        listenMode: 'turn',
        ttsSpeed: this.consumeSpeed(),
        ui: this.buildUi()
      };
    }

    if (cmd === 'slower') {
      this.nextTtsSpeed = 0.85;
      return {
        text: `Sure, I will speak more slowly. ${q.question}`,
        listenMode: 'turn',
        ttsSpeed: 0.85,
        ui: this.buildUi()
      };
    }

    if (cmd === 'skip') {
      void this.saveTurn({ role: 'user', text: '[Skipped question]', part: q.id });
      return this.advanceToNextQuestion('No problem, let us move on.');
    }

    // cmd === 'hint'
    const res = await fetch('/api/rooms/interview/turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: q,
        answers: this.currentAnswers,
        followUpsUsed: this.followUpsUsed,
        maxFollowUps: this.maxFollowUps,
        strictness: this.config.strictness,
        isLastQuestion: this.index >= this.plan.questions.length - 1,
        hintRequested: true
      })
    });
    if (!res.ok) {
      throw new Error('Failed to generate hint');
    }
    const { decision } = (await res.json()) as { decision: TurnDecision };
    void this.saveTurn({ role: 'assistant', text: decision.say, part: q.id });
    return {
      text: decision.say,
      listenMode: 'turn',
      ttsSpeed: this.consumeSpeed(),
      ui: this.buildUi()
    };
  }

  async finish(): Promise<{ sessionId: string }> {
    if (this.finished) return { sessionId: this.sessionId };
    this.finished = true;

    const res = await fetch('/api/rooms/interview/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: this.sessionId })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw new Error(err?.error?.message || 'Failed to evaluate interview');
    }
    return { sessionId: this.sessionId };
  }
}
