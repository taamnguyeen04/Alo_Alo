import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyPronunciationToIeltsReport } from '@/features/ielts/band';
import type { IeltsReport } from '@/features/ielts/schemas';
import { normalizeModelList } from '../models';
import {
  AzureSpeechPronunciationProvider,
  OpenRouterAudioPronunciationProvider,
  resolvePronunciationProvider,
  scoreToIeltsBand,
  type PronunciationResult
} from '../pronunciation';

function makeDummyWavBuffer(): Buffer {
  const buf = Buffer.alloc(64);
  buf.write('RIFF', 0);
  buf.write('WAVE', 8);
  return buf;
}

function makeCriterion(band: number) {
  return {
    band,
    justification: 'Solid response.',
    evidence: ['I work as an AI engineer.'],
    nextSteps: ['Expand examples further.'],
    confidence: 'medium' as const
  };
}

function makeBaseIeltsReport(pronBand = 6): IeltsReport {
  return {
    criteria: {
      fluencyCoherence: makeCriterion(7),
      lexicalResource: makeCriterion(7),
      grammaticalRangeAccuracy: makeCriterion(6),
      pronunciation: { ...makeCriterion(pronBand), confidence: 'low' }
    },
    correctedTranscript: [],
    usefulExpressions: [],
    sampleAnswers: {
      part1: { question: 'What do you do?', answer: 'I build ML tools.' },
      part2: 'A useful skill I learned was Python.'
    },
    summary: 'Good performance overall.'
  };
}

describe('Pronunciation Assessment', () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    process.env.OPENROUTER_API_KEY = 'sk-or-v1-test-key-for-unit-tests';
    process.env.OPENROUTER_CHAT_MODEL = 'nvidia/nemotron-3.5-super-vl:free';
    process.env.OPENROUTER_PRONUNCIATION_MODEL =
      'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free';
  });

  afterEach(() => {
    process.env = { ...prevEnv };
  });

  it('maps 0-100 scores to whole IELTS bands cleanly', () => {
    expect(scoreToIeltsBand(96)).toBe(9);
    expect(scoreToIeltsBand(88)).toBe(8);
    expect(scoreToIeltsBand(80)).toBe(7);
    expect(scoreToIeltsBand(70)).toBe(6);
    expect(scoreToIeltsBand(60)).toBe(5);
    expect(scoreToIeltsBand(0)).toBe(0);
  });

  it('resolves pronunciation provider according to preference and Azure key state', () => {
    expect(resolvePronunciationProvider({ preference: 'off', azureConfigured: true })).toBeNull();
    expect(
      resolvePronunciationProvider({ preference: 'auto', azureConfigured: false })
    ).toBeInstanceOf(OpenRouterAudioPronunciationProvider);
    expect(
      resolvePronunciationProvider({ preference: 'auto', azureConfigured: true })
    ).toBeInstanceOf(AzureSpeechPronunciationProvider);
    expect(() =>
      resolvePronunciationProvider({ preference: 'azure', azureConfigured: false })
    ).toThrow(/AZURE_SPEECH_KEY/);
  });

  it('sends WAV base64 input_audio to OpenRouter and parses validated PronunciationResult', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const parsedBody = JSON.parse(String(init?.body ?? '{}'));
      expect(parsedBody.model).toBe('nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free');
      expect(parsedBody.reasoning).toEqual({ enabled: false, effort: 'none' });
      const contentParts = parsedBody.messages[0].content;
      expect(contentParts[1].type).toBe('input_audio');
      expect(contentParts[1].input_audio.format).toBe('wav');
      expect(typeof contentParts[1].input_audio.data).toBe('string');

      return new Response(
        JSON.stringify({
          model: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
          choices: [
            {
              message: {
                content: JSON.stringify({
                  overallScore: 79,
                  accuracyScore: 76,
                  fluencyScore: 82,
                  prosodyScore: 78,
                  suggestedBand: 7,
                  summary: 'Phát âm rõ ràng, chỉ cần chú ý thêm âm cuối /t/ và /s/.',
                  mispronouncedWords: [
                    {
                      word: 'project',
                      heardAs: 'pro-jec',
                      issue: 'Thiếu âm cuối /t/',
                      tip: 'Bật nhẹ đầu lưỡi ở âm /t/ cuối từ.',
                      severity: 'medium'
                    }
                  ],
                  endingSounds: ['Hay bỏ âm /t/ cuối câu'],
                  wordStress: ['Nhấn trọng âm chính xác ở đa số từ 2 âm tiết'],
                  intonationNotes: ['Ngữ điệu tự nhiên']
                })
              }
            }
          ],
          usage: { cost: 0 }
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const provider = new OpenRouterAudioPronunciationProvider();
    const result = await provider.assess(makeDummyWavBuffer(), {
      referenceText: 'My latest project uses machine learning.',
      feedbackLanguage: 'vi',
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    expect(result.provider).toBe('openrouter-audio');
    expect(result.confidence).toBe('medium');
    expect(result.suggestedBand).toBe(7);
    expect(result.mispronouncedWords).toHaveLength(1);
    expect(result.mispronouncedWords[0]?.word).toBe('project');
  });

  it('upgrades IELTS pronunciation confidence and recalculates overall band', () => {
    const base = makeBaseIeltsReport(6);

    const noAudio = applyPronunciationToIeltsReport(base, null);
    expect(noAudio.report.criteria.pronunciation.confidence).toBe('low');
    expect(noAudio.overallBand).toBe(6.5);

    const azureResult: PronunciationResult = {
      provider: 'azure-speech',
      model: 'azure-speech:eastus:en-US',
      confidence: 'high',
      overallScore: 88,
      accuracyScore: 87,
      fluencyScore: 89,
      prosodyScore: 86,
      suggestedBand: 8,
      summary: 'Strong acoustic pronunciation.',
      mispronouncedWords: [],
      endingSounds: [],
      wordStress: [],
      intonationNotes: [],
      costUsd: 0
    };

    const withAzure = applyPronunciationToIeltsReport(base, azureResult);
    expect(withAzure.report.criteria.pronunciation.confidence).toBe('high');
    expect(withAzure.report.criteria.pronunciation.band).toBe(8);
    // (7 + 7 + 6 + 8) / 4 = 7.0
    expect(withAzure.overallBand).toBe(7);
  });

  it('filters audio-input models cleanly for kind="audio"', () => {
    const list = normalizeModelList(
      [
        {
          id: 'text/only',
          architecture: { input_modalities: ['text'], output_modalities: ['text'] },
          pricing: { prompt: '0', completion: '0' }
        },
        {
          id: 'nvidia/omni:free',
          architecture: { input_modalities: ['text', 'audio'], output_modalities: ['text'] },
          pricing: { prompt: '0', completion: '0' }
        }
      ],
      'audio'
    );
    expect(list.map((m) => m.id)).toEqual(['nvidia/omni:free']);
  });
});
