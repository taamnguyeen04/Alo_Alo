import 'server-only';
import { getDb, schema } from '@/lib/db/client';
import type { AiSettingsOverrides } from '@/lib/ai/env';
import {
  AppSettingsPatchSchema,
  AppSettingsSchema,
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type AppSettingsPatch,
  type SettingKey
} from './types';

function getEnvDefaults(): AppSettings {
  const chatModel =
    process.env.OPENROUTER_CHAT_MODEL?.trim() || DEFAULT_APP_SETTINGS['models.chat'];
  const evalModel = process.env.OPENROUTER_EVAL_MODEL?.trim() || chatModel;
  const sttModel = process.env.OPENROUTER_STT_MODEL?.trim() || DEFAULT_APP_SETTINGS['models.stt'];
  const ttsModel = process.env.OPENROUTER_TTS_MODEL?.trim() || DEFAULT_APP_SETTINGS['models.tts'];
  const pronunciationModel =
    process.env.OPENROUTER_PRONUNCIATION_MODEL?.trim() ||
    DEFAULT_APP_SETTINGS['models.pronunciation'];
  const ttsVoice = process.env.OPENROUTER_TTS_VOICE?.trim() || DEFAULT_APP_SETTINGS['tts.voice'];
  const dailyMinutesRaw = Number(process.env.APP_DAILY_LIMIT_MINUTES);
  const dailyMinutes =
    Number.isInteger(dailyMinutesRaw) && dailyMinutesRaw >= 5 && dailyMinutesRaw <= 480
      ? dailyMinutesRaw
      : DEFAULT_APP_SETTINGS['limits.dailyMinutes'];
  const keepRecordings =
    process.env.APP_KEEP_RECORDINGS === 'true'
      ? true
      : process.env.APP_KEEP_RECORDINGS === 'false'
        ? false
        : DEFAULT_APP_SETTINGS['recordings.keep'];

  return {
    ...DEFAULT_APP_SETTINGS,
    'models.chat': chatModel,
    'models.eval': evalModel,
    'models.stt': sttModel,
    'models.tts': ttsModel,
    'models.pronunciation': pronunciationModel,
    'tts.voice': ttsVoice,
    'limits.dailyMinutes': dailyMinutes,
    'recordings.keep': keepRecordings
  };
}

export async function getSettings(): Promise<AppSettings> {
  const defaults = getEnvDefaults();
  const db = await getDb();
  const rows = await db.select().from(schema.settings);

  const merged: Record<string, unknown> = { ...defaults };
  for (const row of rows) {
    if (row.key in DEFAULT_APP_SETTINGS && row.value !== undefined && row.value !== null) {
      merged[row.key] = row.value;
    }
  }

  const parsed = AppSettingsSchema.safeParse(merged);
  return parsed.success ? parsed.data : defaults;
}

export async function updateSettings(patch: AppSettingsPatch): Promise<AppSettings> {
  const validated = AppSettingsPatchSchema.parse(patch);
  const db = await getDb();

  const entries = Object.entries(validated) as Array<[SettingKey, AppSettings[SettingKey]]>;
  for (const [key, value] of entries) {
    if (value === undefined) continue;
    await db.insert(schema.settings).values({ key, value }).onConflictDoUpdate({
      target: schema.settings.key,
      set: { value }
    });
  }

  return getSettings();
}

export async function getAiSettingsOverrides(): Promise<AiSettingsOverrides> {
  const current = await getSettings();
  return {
    chatModel: current['models.chat'],
    evalModel: current['models.eval'],
    sttModel: current['models.stt'],
    ttsModel: current['models.tts'],
    pronunciationModel: current['models.pronunciation'],
    pronunciationProvider: current['pronunciation.provider'],
    ttsVoice: current['tts.voice'],
    ttsSpeed: current['tts.speed'],
    dailyLimitMinutes: current['limits.dailyMinutes'],
    keepRecordings: current['recordings.keep']
  };
}
