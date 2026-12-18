import { z } from 'zod';

export const AppSettingsSchema = z.object({
  'models.chat': z.string().trim().min(1),
  'models.eval': z.string().trim().min(1),
  'models.stt': z.string().trim().min(1),
  'models.tts': z.string().trim().min(1),
  'models.pronunciation': z.string().trim().min(1),
  'pronunciation.provider': z.enum(['auto', 'openrouter', 'azure', 'off']),
  'tts.voice': z.string().trim().min(1),
  'tts.speed': z.number().min(0.5).max(2.0),
  'voice.headphones': z.boolean(),
  'voice.deviceId': z.string(),
  'vad.positiveSpeechThreshold': z.number().min(0.1).max(0.95),
  'vad.redemptionMs.chill': z.number().int().min(300).max(5000),
  'vad.redemptionMs.interview': z.number().int().min(300).max(5000),
  'vad.redemptionMs.ielts': z.number().int().min(300).max(5000),
  'feedback.language': z.enum(['vi', 'en']),
  'limits.dailyMinutes': z.number().int().min(5).max(480),
  'recordings.keep': z.boolean(),
  'chill.proactiveMinutes': z.number().int().min(0).max(60),
  'anki.enabled': z.boolean(),
  'anki.url': z.url(),
  'anki.deck': z.string().trim(),
  'anki.filter': z.enum(['new_and_due', 'new', 'due', 'leech']),
  'anki.intervalMinutes': z.number().int().min(5).max(180),
  'anki.cardsPerSprint': z.number().int().min(5).max(100),
  'anki.strictMode': z.boolean(),
  'anki.autoPlayAudio': z.boolean(),
  'anki.activeHoursStart': z.number().int().min(0).max(23),
  'anki.activeHoursEnd': z.number().int().min(0).max(23),
  'anki.pushModel': z.string().trim(),
  'anki.pushFrontField': z.string().trim(),
  'anki.pushBackField': z.string().trim()
});

export type AppSettings = z.infer<typeof AppSettingsSchema>;
export type SettingKey = keyof AppSettings;

export const AppSettingsPatchSchema = AppSettingsSchema.partial();
export type AppSettingsPatch = z.infer<typeof AppSettingsPatchSchema>;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  'models.chat': 'nvidia/nemotron-3.5-super-vl:free',
  'models.eval': 'nvidia/nemotron-3-ultra-550b-a55b:free',
  'models.stt': 'fish-audio/transcribe-2-pro:free',
  'models.tts': 'fish-audio/s3-pro:free',
  'models.pronunciation': 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'pronunciation.provider': 'auto',
  'tts.voice': 'alloy',
  'tts.speed': 1.0,
  'voice.headphones': false,
  'voice.deviceId': '',
  'vad.positiveSpeechThreshold': 0.5,
  'vad.redemptionMs.chill': 900,
  'vad.redemptionMs.interview': 1400,
  'vad.redemptionMs.ielts': 1200,
  'feedback.language': 'vi',
  'limits.dailyMinutes': 60,
  'recordings.keep': false,
  'chill.proactiveMinutes': 0,
  'anki.enabled': false,
  'anki.url': 'http://127.0.0.1:8765',
  'anki.deck': '',
  'anki.filter': 'new_and_due',
  'anki.intervalMinutes': 15,
  'anki.cardsPerSprint': 30,
  'anki.strictMode': false,
  'anki.autoPlayAudio': true,
  'anki.activeHoursStart': 8,
  'anki.activeHoursEnd': 23,
  'anki.pushModel': 'Basic',
  'anki.pushFrontField': 'Front',
  'anki.pushBackField': 'Back'
};
