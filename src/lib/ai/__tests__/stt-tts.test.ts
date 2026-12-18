import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanTranscriptText, transcribe } from '../stt';
import { synthesize } from '../tts';

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env.OPENROUTER_API_KEY = 'sk-or-v1-test-key-0000000';
  process.env.OPENROUTER_CHAT_MODEL = 'nvidia/nemotron-3.5-super-vl:free';
  process.env.OPENROUTER_STT_MODEL = 'fish-audio/transcribe-2-pro:free';
  process.env.OPENROUTER_TTS_MODEL = 'fish-audio/s3-pro:free';
  process.env.OPENROUTER_TTS_VOICE = 'alloy';
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('stt.transcribe', () => {
  it('cleans speaker tags and falls back to plain json when verbose_json returns 400', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('verbose_json unsupported', { status: 400 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            text: '<|speaker:0|> Hello from test.',
            usage: { seconds: 2, cost: 0 }
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const wav = new Uint8Array([1, 2, 3, 4]).buffer;
    const res = await transcribe(wav, { withTimestamps: true, fetchImpl: mockFetch });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    const firstBody = JSON.parse(String(mockFetch.mock.calls[0]?.[1]?.body));
    const secondBody = JSON.parse(String(mockFetch.mock.calls[1]?.[1]?.body));
    expect(firstBody.response_format).toBe('verbose_json');
    expect(firstBody.input_audio.format).toBe('wav');
    expect(secondBody.response_format).toBeUndefined();
    expect(res.text).toBe('Hello from test.');
    expect(res.durationSec).toBe(2);
    expect(res.costUsd).toBe(0);
  });

  it('strips speaker diarization tags cleanly', () => {
    expect(cleanTranscriptText('<|speaker:0|>  Hi   there  ')).toBe('Hi there');
  });
});

describe('tts.synthesize', () => {
  it('requests mp3 and retries without speed/instructions when provider returns 400', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('speed unsupported', { status: 400 }))
      .mockResolvedValueOnce(
        new Response(new Uint8Array([0xff, 0xfb]), {
          status: 200,
          headers: { 'Content-Type': 'audio/mpeg' }
        })
      );

    const res = await synthesize('Hello world', {
      speed: 0.85,
      instructions: 'Speak slowly',
      fetchImpl: mockFetch
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    const firstBody = JSON.parse(String(mockFetch.mock.calls[0]?.[1]?.body));
    const secondBody = JSON.parse(String(mockFetch.mock.calls[1]?.[1]?.body));
    expect(firstBody.response_format).toBe('mp3');
    expect(firstBody.speed).toBe(0.85);
    expect(firstBody.instructions).toBe('Speak slowly');
    expect(secondBody.speed).toBeUndefined();
    expect(secondBody.instructions).toBeUndefined();
    expect(res.contentType).toBe('audio/mpeg');
  });
});
