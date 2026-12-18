import 'server-only';
import { z } from 'zod';
import { getAiConfig } from '../env';
import { AiError, mapOpenRouterError } from '../errors';
import { getOpenRouterHeaders, OPENROUTER_BASE_URL } from '../openrouter';
import {
  MispronouncedWordSchema,
  PronunciationResultSchema,
  scoreToIeltsBand,
  type PronunciationAssessOptions,
  type PronunciationProvider,
  type PronunciationResult
} from './types';

const OpenRouterPronunciationPayloadSchema = z.object({
  overallScore: z.coerce.number().min(0).max(100),
  accuracyScore: z.coerce.number().min(0).max(100),
  fluencyScore: z.coerce.number().min(0).max(100),
  prosodyScore: z.coerce.number().min(0).max(100).optional(),
  suggestedBand: z.coerce.number().min(0).max(9).optional(),
  summary: z.string().trim().min(1),
  mispronouncedWords: z.array(MispronouncedWordSchema).max(20).default([]),
  endingSounds: z.array(z.string().trim().min(1)).max(8).default([]),
  wordStress: z.array(z.string().trim().min(1)).max(8).default([]),
  intonationNotes: z.array(z.string().trim().min(1)).max(8).default([])
});

interface ChatCompletionResponse {
  model?: string;
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
  usage?: {
    cost?: number;
  };
}

function extractTextContent(
  content: string | Array<{ type?: string; text?: string }> | undefined
): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map((part) => part.text ?? '').join('\n');
  }
  return '';
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Model did not return a JSON object');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

export class OpenRouterAudioPronunciationProvider implements PronunciationProvider {
  readonly id = 'openrouter-audio' as const;

  async assess(
    wav: Buffer,
    options: PronunciationAssessOptions = {}
  ): Promise<PronunciationResult> {
    if (!wav || wav.length < 44) {
      throw new AiError(
        'BAD_REQUEST',
        400,
        'File âm thanh WAV rỗng hoặc quá ngắn để chấm phát âm.'
      );
    }

    const config = await getAiConfig();
    const model = options.model || config.pronunciationModel;
    const langLabel = options.feedbackLanguage === 'en' ? 'English' : 'Vietnamese';
    const fetcher = options.fetchImpl ?? fetch;

    const refBlock = options.referenceText?.trim()
      ? `Reference transcript (from ASR, may hide mispronunciations): """${options.referenceText.trim().slice(0, 3000)}"""`
      : 'No reference transcript provided; assess the spoken English directly.';

    const promptText = `You are a strict English pronunciation coach evaluating a Vietnamese learner's spoken audio.
Listen carefully to the attached WAV recording for:
1) Individual mispronounced words (dropped/distorted consonants, vowel errors, L/R, TH, S/SH, /ɪ/ vs /iː/, etc.)
2) Ending sounds (final /s/, /z/, /t/, /d/, /ed/, consonant clusters)
3) Word stress & syllable stress
4) Intonation, sentence rhythm, and connected speech

${refBlock}

Return ONLY a valid JSON object matching this exact structure (no markdown commentary outside JSON):
{
  "overallScore": number (0-100),
  "accuracyScore": number (0-100),
  "fluencyScore": number (0-100),
  "prosodyScore": number (0-100),
  "suggestedBand": integer (0-9, IELTS Pronunciation band),
  "summary": "2-3 sentence summary in ${langLabel}",
  "mispronouncedWords": [
    {
      "word": "single English word from the speech",
      "heardAs": "approximate pronunciation heard (optional)",
      "issue": "specific pronunciation issue in ${langLabel}",
      "tip": "actionable mouth/tongue tip in ${langLabel}",
      "severity": "high" | "medium" | "low"
    }
  ],
  "endingSounds": ["concise observation in ${langLabel}"],
  "wordStress": ["concise observation in ${langLabel}"],
  "intonationNotes": ["concise observation in ${langLabel}"]
}
Keep English target words in English; write summary, issue, tip, and notes in ${langLabel}.`;

    const requestBody = JSON.stringify({
      model,
      reasoning: { enabled: false, effort: 'none' },
      temperature: 0.2,
      max_tokens: 1400,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: promptText },
            {
              type: 'input_audio',
              input_audio: {
                data: wav.toString('base64'),
                format: 'wav'
              }
            }
          ]
        }
      ]
    });

    const headers = {
      ...getOpenRouterHeaders(config.apiKey),
      'Content-Type': 'application/json'
    };

    let res: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      res = await fetcher(`${OPENROUTER_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers,
        body: requestBody,
        signal: AbortSignal.timeout(60_000)
      });
      if (res.ok || (res.status !== 429 && res.status < 500) || attempt === 1) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
    }

    if (!res || !res.ok) {
      const bodyText = res ? await res.text() : 'No response';
      throw mapOpenRouterError(res?.status ?? 502, bodyText);
    }

    const payload = (await res.json()) as ChatCompletionResponse;
    const rawText = extractTextContent(payload.choices?.[0]?.message?.content);

    try {
      const parsedJson = extractJsonObject(rawText);
      const data = OpenRouterPronunciationPayloadSchema.parse(parsedJson);
      const suggestedBand =
        typeof data.suggestedBand === 'number'
          ? Math.max(0, Math.min(9, Math.round(data.suggestedBand)))
          : scoreToIeltsBand(data.overallScore);

      return PronunciationResultSchema.parse({
        provider: 'openrouter-audio',
        model: payload.model || model,
        confidence: 'medium',
        overallScore: Math.round(data.overallScore),
        accuracyScore: Math.round(data.accuracyScore),
        fluencyScore: Math.round(data.fluencyScore),
        prosodyScore:
          typeof data.prosodyScore === 'number' ? Math.round(data.prosodyScore) : undefined,
        suggestedBand,
        summary: data.summary,
        mispronouncedWords: data.mispronouncedWords,
        endingSounds: data.endingSounds,
        wordStress: data.wordStress,
        intonationNotes: data.intonationNotes,
        costUsd: typeof payload.usage?.cost === 'number' ? payload.usage.cost : 0
      });
    } catch (err) {
      throw new AiError(
        'PARSE_ERROR',
        502,
        `Model chấm phát âm (${model}) trả về JSON chưa hợp lệ: ${err instanceof Error ? err.message : 'parse error'}`
      );
    }
  }
}
