import 'server-only';
import { z } from 'zod';
import { AiError } from './errors';

export const EnvSchema = z.object({
  OPENROUTER_API_KEY: z.string().trim().min(10, 'Thiếu OPENROUTER_API_KEY trong .env.local'),
  OPENROUTER_CHAT_MODEL: z.string().trim().min(1, 'Thiếu OPENROUTER_CHAT_MODEL trong .env.local'),
  OPENROUTER_EVAL_MODEL: z.string().trim().optional(),
  OPENROUTER_STT_MODEL: z.string().trim().default('fish-audio/transcribe-2-pro:free'),
  OPENROUTER_TTS_MODEL: z.string().trim().default('fish-audio/s3-pro:free'),
  OPENROUTER_TTS_VOICE: z.string().trim().default('alloy'),
  OPENROUTER_PRONUNCIATION_MODEL: z
    .string()
    .trim()
    .default('nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free'),
  AZURE_SPEECH_KEY: z.string().trim().optional(),
  AZURE_SPEECH_REGION: z.string().trim().optional(),
  DATABASE_URL: z.string().trim().default('file:./data/alo.db'),
  APP_DAILY_LIMIT_MINUTES: z.coerce.number().int().positive().default(60),
  APP_KEEP_RECORDINGS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true')
});

export type ParsedEnv = z.infer<typeof EnvSchema>;

export type PronunciationProviderPreference = 'auto' | 'openrouter' | 'azure' | 'off';

export interface AiRuntimeConfig {
  apiKey: string;
  chatModel: string;
  evalModel: string;
  sttModel: string;
  ttsModel: string;
  pronunciationModel: string;
  pronunciationProvider: PronunciationProviderPreference;
  azureSpeechKey?: string;
  azureSpeechRegion?: string;
  ttsVoice: string;
  ttsSpeed: number;
  dailyLimitMinutes: number;
  keepRecordings: boolean;
}

export interface AiSettingsOverrides {
  chatModel?: string;
  evalModel?: string;
  sttModel?: string;
  ttsModel?: string;
  pronunciationModel?: string;
  pronunciationProvider?: PronunciationProviderPreference;
  ttsVoice?: string;
  ttsSpeed?: number;
  dailyLimitMinutes?: number;
  keepRecordings?: boolean;
}

type SettingsOverrideLoader = () => Promise<AiSettingsOverrides | null>;

let overrideLoader: SettingsOverrideLoader | null = null;

/** Registered by the settings layer (Phase 3) so DB settings override env defaults. */
export function registerAiSettingsLoader(loader: SettingsOverrideLoader): void {
  overrideLoader = loader;
}

export function parseEnv(source: Record<string, string | undefined> = process.env): ParsedEnv {
  const result = EnvSchema.safeParse({
    OPENROUTER_API_KEY: source.OPENROUTER_API_KEY,
    OPENROUTER_CHAT_MODEL: source.OPENROUTER_CHAT_MODEL,
    OPENROUTER_EVAL_MODEL: source.OPENROUTER_EVAL_MODEL || undefined,
    OPENROUTER_STT_MODEL: source.OPENROUTER_STT_MODEL || undefined,
    OPENROUTER_TTS_MODEL: source.OPENROUTER_TTS_MODEL || undefined,
    OPENROUTER_TTS_VOICE: source.OPENROUTER_TTS_VOICE || undefined,
    OPENROUTER_PRONUNCIATION_MODEL: source.OPENROUTER_PRONUNCIATION_MODEL || undefined,
    AZURE_SPEECH_KEY: source.AZURE_SPEECH_KEY || undefined,
    AZURE_SPEECH_REGION: source.AZURE_SPEECH_REGION || undefined,
    DATABASE_URL: source.DATABASE_URL || undefined,
    APP_DAILY_LIMIT_MINUTES: source.APP_DAILY_LIMIT_MINUTES || undefined,
    APP_KEEP_RECORDINGS: source.APP_KEEP_RECORDINGS || undefined
  });

  if (!result.success) {
    const missingKey = result.error.issues.some((i) => i.path[0] === 'OPENROUTER_API_KEY');
    const summary = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new AiError(
      missingKey ? 'MISSING_API_KEY' : 'INVALID_CONFIG',
      503,
      `Cấu hình môi trường chưa đầy đủ: ${summary}`
    );
  }
  return result.data;
}

export function getEnv(): ParsedEnv {
  return parseEnv(process.env);
}

export async function getAiConfig(): Promise<AiRuntimeConfig> {
  const env = getEnv();
  let overrides: AiSettingsOverrides | null = null;
  if (overrideLoader) {
    overrides = await overrideLoader().catch(() => null);
  } else if (!process.env.VITEST) {
    try {
      const { getAiSettingsOverrides } = await import('@/features/settings/api/data');
      overrides = await getAiSettingsOverrides();
    } catch {
      overrides = null;
    }
  }

  const chatModel = overrides?.chatModel || env.OPENROUTER_CHAT_MODEL;
  return {
    apiKey: env.OPENROUTER_API_KEY,
    chatModel,
    evalModel: overrides?.evalModel || env.OPENROUTER_EVAL_MODEL || chatModel,
    sttModel: overrides?.sttModel || env.OPENROUTER_STT_MODEL,
    ttsModel: overrides?.ttsModel || env.OPENROUTER_TTS_MODEL,
    pronunciationModel: overrides?.pronunciationModel || env.OPENROUTER_PRONUNCIATION_MODEL,
    pronunciationProvider: overrides?.pronunciationProvider ?? 'auto',
    azureSpeechKey: env.AZURE_SPEECH_KEY,
    azureSpeechRegion: env.AZURE_SPEECH_REGION,
    ttsVoice: overrides?.ttsVoice || env.OPENROUTER_TTS_VOICE,
    ttsSpeed: overrides?.ttsSpeed ?? 1.0,
    dailyLimitMinutes: overrides?.dailyLimitMinutes ?? env.APP_DAILY_LIMIT_MINUTES,
    keepRecordings: overrides?.keepRecordings ?? env.APP_KEEP_RECORDINGS
  };
}
