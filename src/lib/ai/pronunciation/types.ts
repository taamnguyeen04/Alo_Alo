import { z } from 'zod';

export const MispronouncedWordSchema = z.object({
  word: z.string().trim().min(1),
  heardAs: z.string().trim().optional(),
  issue: z.string().trim().min(1),
  tip: z.string().trim().min(1),
  severity: z.enum(['high', 'medium', 'low']).default('medium'),
  accuracyScore: z.number().min(0).max(100).optional(),
  phonemes: z.array(z.string()).max(16).optional()
});

export type MispronouncedWord = z.infer<typeof MispronouncedWordSchema>;

export const PronunciationResultSchema = z.object({
  provider: z.enum(['openrouter-audio', 'azure-speech']),
  model: z.string().trim().min(1),
  confidence: z.enum(['medium', 'high']),
  overallScore: z.number().min(0).max(100),
  accuracyScore: z.number().min(0).max(100),
  fluencyScore: z.number().min(0).max(100),
  prosodyScore: z.number().min(0).max(100).optional(),
  suggestedBand: z.number().int().min(0).max(9),
  summary: z.string().trim().min(1),
  mispronouncedWords: z.array(MispronouncedWordSchema).max(20).default([]),
  endingSounds: z.array(z.string().trim().min(1)).max(8).default([]),
  wordStress: z.array(z.string().trim().min(1)).max(8).default([]),
  intonationNotes: z.array(z.string().trim().min(1)).max(8).default([]),
  costUsd: z.number().nonnegative().default(0)
});

export type PronunciationResult = z.infer<typeof PronunciationResultSchema>;

export interface PronunciationAssessOptions {
  referenceText?: string;
  feedbackLanguage?: 'vi' | 'en';
  unscripted?: boolean;
  model?: string;
  fetchImpl?: typeof fetch;
}

export interface PronunciationProvider {
  readonly id: 'openrouter-audio' | 'azure-speech';
  assess(wav: Buffer, options?: PronunciationAssessOptions): Promise<PronunciationResult>;
}

/** Maps a 0–100 pronunciation score onto a whole IELTS band (0–9). */
export function scoreToIeltsBand(score: number): number {
  const clamped = Math.max(0, Math.min(100, score));
  if (clamped >= 93) return 9;
  if (clamped >= 86) return 8;
  if (clamped >= 78) return 7;
  if (clamped >= 68) return 6;
  if (clamped >= 56) return 5;
  if (clamped >= 44) return 4;
  if (clamped >= 30) return 3;
  if (clamped >= 18) return 2;
  if (clamped >= 8) return 1;
  return 0;
}
