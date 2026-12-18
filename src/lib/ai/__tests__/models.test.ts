import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearModelsCache, listModels } from '../models';

describe('listModels', () => {
  beforeEach(() => {
    clearModelsCache();
  });

  it('normalizes and sorts free models first, caching results', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              id: 'paid/model-a',
              name: 'Paid Model',
              context_length: 128000,
              pricing: { prompt: '0.000001', completion: '0.000002' },
              architecture: { input_modalities: ['text'], output_modalities: ['text'] }
            },
            {
              id: 'free/model-b:free',
              name: 'Free Model',
              context_length: 262144,
              pricing: { prompt: '0', completion: '0' },
              architecture: { input_modalities: ['text'], output_modalities: ['text'] }
            }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const first = await listModels('chat', { fetchImpl: mockFetch });
    const second = await listModels('chat', { fetchImpl: mockFetch });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(first).toHaveLength(2);
    expect(first[0]?.id).toBe('free/model-b:free');
    expect(first[0]?.isFree).toBe(true);
    expect(first[1]?.id).toBe('paid/model-a');
    expect(second).toEqual(first);
  });

  it('passes output_modalities=speech and preserves supported voices for tts', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              id: 'heygen/voice-1:free',
              name: 'HeyGen Free',
              pricing: { prompt: '0', completion: '0' },
              supported_voices: ['nadine', 'bram']
            }
          ]
        }),
        { status: 200 }
      )
    );

    const models = await listModels('tts', { fetchImpl: mockFetch });
    expect(mockFetch.mock.calls[0]?.[0]).toContain('output_modalities=speech');
    expect(models[0]?.voices).toEqual(['nadine', 'bram']);
  });
});
