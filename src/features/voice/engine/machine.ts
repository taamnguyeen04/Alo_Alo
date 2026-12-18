import type { ListenMode, VoiceEvent, VoiceMachineContext } from './types';

const HALLUCINATION_SET = new Set([
  'you',
  'thank you',
  'thank you.',
  'thanks',
  'thanks.',
  'thanks for watching',
  'thanks for watching.',
  'thank you for watching',
  'thank you for watching.',
  'bye',
  'bye.',
  'uh',
  'um',
  'hmm',
  'hm',
  'music',
  'applause',
  'silence',
  'subtitles by the amara.org community'
]);

/** Filters empty strings, < 2 char noise, and common Whisper/ASR silence hallucinations. */
export function isHallucinatedTranscript(rawText: string): boolean {
  const cleaned = rawText.replace(/\[.*?\]|\(.*?\)/g, '').trim();
  if (cleaned.length < 2) return true;
  const normalized = cleaned.toLowerCase().replace(/\s+/g, ' ');
  if (HALLUCINATION_SET.has(normalized)) return true;
  // Pure punctuation or symbols
  if (!/[a-z0-9\u00C0-\u024F\u1E00-\u1EFF]/i.test(cleaned)) return true;
  return false;
}

export function createInitialVoiceContext(headphones = false): VoiceMachineContext {
  return {
    state: 'idle',
    listenMode: 'none',
    headphones,
    error: null,
    lastStateBeforePause: 'idle',
    longTurnBufferedSegments: 0
  };
}

function nextStateAfterSpeech(listenMode: ListenMode): VoiceMachineContext['state'] {
  return listenMode === 'none' ? 'idle' : 'listening';
}

export function voiceReducer(ctx: VoiceMachineContext, event: VoiceEvent): VoiceMachineContext {
  switch (event.type) {
    case 'SET_HEADPHONES':
      return { ...ctx, headphones: event.enabled };

    case 'SET_LISTEN_MODE':
      return {
        ...ctx,
        listenMode: event.listenMode,
        longTurnBufferedSegments:
          event.listenMode === 'long-turn' ? ctx.longTurnBufferedSegments : 0
      };

    case 'START':
      return {
        ...ctx,
        state: 'starting',
        error: null,
        longTurnBufferedSegments: 0
      };

    case 'READY':
      return {
        ...ctx,
        state: nextStateAfterSpeech(event.listenMode),
        listenMode: event.listenMode,
        error: null
      };

    case 'VAD_SPEECH_START': {
      if (ctx.state === 'listening' && ctx.listenMode !== 'none') {
        return { ...ctx, state: 'userSpeaking', error: null };
      }
      return ctx;
    }

    case 'BARGE_IN': {
      if (ctx.state === 'speaking' && ctx.headphones) {
        return { ...ctx, state: 'userSpeaking', error: null };
      }
      return ctx;
    }

    case 'LONG_TURN_SEGMENT': {
      if (
        ctx.listenMode === 'long-turn' &&
        (ctx.state === 'userSpeaking' || ctx.state === 'listening')
      ) {
        return {
          ...ctx,
          state: 'listening',
          longTurnBufferedSegments: ctx.longTurnBufferedSegments + 1
        };
      }
      return ctx;
    }

    case 'LONG_TURN_COMMIT': {
      if (ctx.listenMode === 'long-turn' && ctx.state !== 'ended' && ctx.state !== 'paused') {
        return {
          ...ctx,
          state: 'transcribing',
          longTurnBufferedSegments: 0
        };
      }
      return ctx;
    }

    case 'VAD_SPEECH_END': {
      if (ctx.state === 'userSpeaking' || ctx.state === 'listening') {
        if (ctx.listenMode === 'long-turn') {
          return {
            ...ctx,
            state: 'listening',
            longTurnBufferedSegments: ctx.longTurnBufferedSegments + 1
          };
        }
        return { ...ctx, state: 'transcribing' };
      }
      return ctx;
    }

    case 'STT_EMPTY': {
      if (ctx.state === 'transcribing') {
        return { ...ctx, state: nextStateAfterSpeech(ctx.listenMode) };
      }
      return ctx;
    }

    case 'STT_DONE': {
      if (isHallucinatedTranscript(event.text)) {
        return { ...ctx, state: nextStateAfterSpeech(ctx.listenMode) };
      }
      if (ctx.state === 'transcribing' || ctx.state === 'listening' || ctx.state === 'idle') {
        return { ...ctx, state: 'thinking', error: null };
      }
      return ctx;
    }

    case 'REPLY_READY': {
      if (event.endSession && !event.hasAudio) {
        return { ...ctx, state: 'ended', listenMode: 'none' };
      }
      if (event.hasAudio) {
        return {
          ...ctx,
          state: 'speaking',
          listenMode: event.listenMode,
          error: null
        };
      }
      return {
        ...ctx,
        state: event.endSession ? 'ended' : nextStateAfterSpeech(event.listenMode),
        listenMode: event.listenMode,
        error: null
      };
    }

    case 'TTS_STARTED':
      return { ...ctx, state: 'speaking', error: null };

    case 'TTS_ENDED': {
      if (ctx.state === 'speaking') {
        return {
          ...ctx,
          state: nextStateAfterSpeech(ctx.listenMode)
        };
      }
      return ctx;
    }

    case 'PAUSE': {
      if (ctx.state === 'idle' || ctx.state === 'ended' || ctx.state === 'paused') {
        return ctx;
      }
      const prev = ctx.state === 'speaking' ? 'speaking' : 'listening';
      return { ...ctx, state: 'paused', lastStateBeforePause: prev };
    }

    case 'RESUME': {
      if (ctx.state !== 'paused') return ctx;
      return { ...ctx, state: nextStateAfterSpeech(ctx.listenMode), error: null };
    }

    case 'ERROR':
      return { ...ctx, state: 'error', error: event.message };

    case 'RETRY': {
      if (ctx.state !== 'error') return ctx;
      return { ...ctx, state: nextStateAfterSpeech(ctx.listenMode), error: null };
    }

    case 'END':
      return { ...ctx, state: 'ended', listenMode: 'none', error: null };

    default:
      return ctx;
  }
}
