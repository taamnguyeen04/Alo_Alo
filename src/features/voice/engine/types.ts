export type ListenMode = 'turn' | 'long-turn' | 'none';

export type VoiceState =
  | 'idle'
  | 'starting'
  | 'listening'
  | 'userSpeaking'
  | 'transcribing'
  | 'thinking'
  | 'speaking'
  | 'paused'
  | 'ended'
  | 'error';

export type TimerEventKind = 'prep-ended' | 'speak-ended';

export type RoomCommandKind = 'hint' | 'skip' | 'repeat' | 'slower';

export interface UserTurnMetrics {
  speechMs: number;
  wordCount: number;
  wpm: number;
  longPauses: number;
}

export interface UserTurn {
  text: string;
  audio?: Blob;
  metrics: UserTurnMetrics;
}

export interface AssistantReply {
  text: string | AsyncIterable<string>;
  listenMode: ListenMode;
  timerMs?: number;
  ttsSpeed?: number;
  ttsCacheKey?: string;
  ui?: Record<string, unknown>;
  endSession?: boolean;
}

export interface RoomController {
  start(): Promise<AssistantReply>;
  onUserTurn(turn: UserTurn): Promise<AssistantReply>;
  onTimer?(event: TimerEventKind): Promise<AssistantReply>;
  onCommand?(cmd: RoomCommandKind): Promise<AssistantReply>;
  onProactiveIdle?(): Promise<AssistantReply | null>;
  finish(): Promise<{ sessionId: string }>;
}

export interface TranscriptItem {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  part?: string;
  metrics?: UserTurnMetrics;
  createdAt: number;
}

export interface TurnLatency {
  sttMs: number;
  llmMs: number;
  ttsMs: number;
  totalMs: number;
  at: number;
}

export interface VoiceMachineContext {
  state: VoiceState;
  listenMode: ListenMode;
  headphones: boolean;
  error: string | null;
  lastStateBeforePause: 'listening' | 'speaking' | 'idle';
  longTurnBufferedSegments: number;
}

export type VoiceEvent =
  | { type: 'START' }
  | { type: 'READY'; listenMode: ListenMode }
  | { type: 'VAD_SPEECH_START' }
  | { type: 'VAD_SPEECH_END' }
  | { type: 'LONG_TURN_SEGMENT' }
  | { type: 'LONG_TURN_COMMIT' }
  | { type: 'STT_DONE'; text: string }
  | { type: 'STT_EMPTY' }
  | { type: 'REPLY_READY'; listenMode: ListenMode; hasAudio: boolean; endSession?: boolean }
  | { type: 'TTS_STARTED' }
  | { type: 'TTS_ENDED' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'BARGE_IN' }
  | { type: 'SET_HEADPHONES'; enabled: boolean }
  | { type: 'SET_LISTEN_MODE'; listenMode: ListenMode }
  | { type: 'END' }
  | { type: 'ERROR'; message: string }
  | { type: 'RETRY' };
