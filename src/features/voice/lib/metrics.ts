import type { UserTurnMetrics } from '../engine/types';

export interface TimedWord {
  word: string;
  start: number;
  end: number;
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

/**
 * Computes speaking rate (WPM) and pauses > 1.0 s from word timestamps when available,
 * falling back to VAD speech duration otherwise.
 */
export function computeTurnMetrics(
  text: string,
  speechMs: number,
  words?: TimedWord[],
  pauseThresholdSec = 1.0
): UserTurnMetrics {
  const wordCount = countWords(text);
  let effectiveSpeechMs = Math.max(0, Math.round(speechMs));
  let longPauses = 0;

  if (Array.isArray(words) && words.length > 0) {
    const first = words[0];
    const last = words[words.length - 1];
    if (first && last && last.end > first.start) {
      const fromWordsMs = Math.round((last.end - first.start) * 1000);
      if (effectiveSpeechMs === 0 || fromWordsMs > 0) {
        effectiveSpeechMs = Math.max(effectiveSpeechMs, fromWordsMs);
      }
    }

    for (let i = 1; i < words.length; i++) {
      const prev = words[i - 1];
      const curr = words[i];
      if (!prev || !curr) continue;
      const gap = curr.start - prev.end;
      if (gap >= pauseThresholdSec) {
        longPauses++;
      }
    }
  }

  const minutes = effectiveSpeechMs / 60_000;
  const wpm = minutes > 0 && wordCount > 0 ? Math.round(wordCount / minutes) : 0;

  return {
    speechMs: effectiveSpeechMs,
    wordCount,
    wpm,
    longPauses
  };
}
