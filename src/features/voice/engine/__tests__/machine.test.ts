import { describe, expect, it } from 'vitest';
import { createInitialVoiceContext, isHallucinatedTranscript, voiceReducer } from '../machine';

describe('voiceReducer', () => {
  it('follows the standard hands-free turn lifecycle', () => {
    let ctx = createInitialVoiceContext(false);
    ctx = voiceReducer(ctx, { type: 'START' });
    expect(ctx.state).toBe('starting');

    ctx = voiceReducer(ctx, { type: 'READY', listenMode: 'turn' });
    expect(ctx.state).toBe('listening');

    ctx = voiceReducer(ctx, { type: 'VAD_SPEECH_START' });
    expect(ctx.state).toBe('userSpeaking');

    ctx = voiceReducer(ctx, { type: 'VAD_SPEECH_END' });
    expect(ctx.state).toBe('transcribing');

    ctx = voiceReducer(ctx, { type: 'STT_DONE', text: 'I am practicing English.' });
    expect(ctx.state).toBe('thinking');

    ctx = voiceReducer(ctx, { type: 'REPLY_READY', listenMode: 'turn', hasAudio: true });
    expect(ctx.state).toBe('speaking');

    ctx = voiceReducer(ctx, { type: 'TTS_ENDED' });
    expect(ctx.state).toBe('listening');
  });

  it('ignores STT_EMPTY and Whisper hallucinations without calling LLM', () => {
    expect(isHallucinatedTranscript('')).toBe(true);
    expect(isHallucinatedTranscript('a')).toBe(true);
    expect(isHallucinatedTranscript('Thank you.')).toBe(true);
    expect(isHallucinatedTranscript('you')).toBe(true);
    expect(isHallucinatedTranscript('I went to the coffee shop.')).toBe(false);

    let ctx = createInitialVoiceContext(false);
    ctx = voiceReducer(ctx, { type: 'READY', listenMode: 'turn' });
    ctx = voiceReducer(ctx, { type: 'VAD_SPEECH_START' });
    ctx = voiceReducer(ctx, { type: 'VAD_SPEECH_END' });
    ctx = voiceReducer(ctx, { type: 'STT_DONE', text: 'Thank you.' });
    expect(ctx.state).toBe('listening');
  });

  it('allows barge-in only when headphones mode is enabled', () => {
    let speakers = createInitialVoiceContext(false);
    speakers = voiceReducer(speakers, { type: 'REPLY_READY', listenMode: 'turn', hasAudio: true });
    speakers = voiceReducer(speakers, { type: 'BARGE_IN' });
    expect(speakers.state).toBe('speaking');

    let headphones = createInitialVoiceContext(true);
    headphones = voiceReducer(headphones, {
      type: 'REPLY_READY',
      listenMode: 'turn',
      hasAudio: true
    });
    headphones = voiceReducer(headphones, { type: 'BARGE_IN' });
    expect(headphones.state).toBe('userSpeaking');
  });

  it('buffers multiple segments during long-turn mode until explicit commit', () => {
    let ctx = createInitialVoiceContext(false);
    ctx = voiceReducer(ctx, { type: 'READY', listenMode: 'long-turn' });

    ctx = voiceReducer(ctx, { type: 'VAD_SPEECH_START' });
    ctx = voiceReducer(ctx, { type: 'VAD_SPEECH_END' });
    expect(ctx.state).toBe('listening');
    expect(ctx.longTurnBufferedSegments).toBe(1);

    ctx = voiceReducer(ctx, { type: 'VAD_SPEECH_START' });
    ctx = voiceReducer(ctx, { type: 'VAD_SPEECH_END' });
    expect(ctx.state).toBe('listening');
    expect(ctx.longTurnBufferedSegments).toBe(2);

    ctx = voiceReducer(ctx, { type: 'LONG_TURN_COMMIT' });
    expect(ctx.state).toBe('transcribing');
    expect(ctx.longTurnBufferedSegments).toBe(0);
  });
});
