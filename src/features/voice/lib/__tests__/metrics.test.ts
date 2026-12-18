import { describe, expect, it } from 'vitest';
import { computeTurnMetrics } from '../metrics';

describe('computeTurnMetrics', () => {
  it('computes wpm and counts pauses >= 1s from word timestamps', () => {
    const words = [
      { word: 'I', start: 0.0, end: 0.2 },
      { word: 'love', start: 0.25, end: 0.5 },
      { word: 'machine', start: 1.8, end: 2.3 }, // 1.3s pause
      { word: 'learning', start: 2.4, end: 2.9 },
      { word: 'projects', start: 4.2, end: 5.0 } // 1.3s pause
    ];

    const result = computeTurnMetrics('I love machine learning projects', 4500, words);
    expect(result.wordCount).toBe(5);
    expect(result.longPauses).toBe(2);
    expect(result.speechMs).toBe(5000);
    expect(result.wpm).toBe(60);
  });

  it('falls back to VAD speechMs when word timestamps are absent', () => {
    const result = computeTurnMetrics('Hello world how are you today', 3000);
    expect(result.wordCount).toBe(6);
    expect(result.wpm).toBe(120);
    expect(result.longPauses).toBe(0);
  });
});
