import { describe, expect, it } from 'vitest';
import { SentenceStreamBuffer, splitSentences } from '../sentence-split';

describe('splitSentences', () => {
  it('preserves abbreviations, decimals and handles ellipses', () => {
    const text =
      'Dr. Smith mentioned e.g. GPT-4 and accuracy of 98.5 percent. Did it work? Well... yes it did!';
    const parts = splitSentences(text);
    expect(parts).toEqual([
      'Dr. Smith mentioned e.g. GPT-4 and accuracy of 98.5 percent.',
      'Did it work?',
      'Well...',
      'yes it did!'
    ]);
  });

  it('streams incremental chunks cleanly via SentenceStreamBuffer', () => {
    const buf = new SentenceStreamBuffer();
    expect(buf.push('Hello Dr. ')).toEqual([]);
    expect(buf.push('Strange! How are ')).toEqual(['Hello Dr. Strange!']);
    expect(buf.push('you today? ')).toEqual(['How are you today?']);
    expect(buf.push('Let us begin')).toEqual([]);
    expect(buf.flush()).toEqual(['Let us begin']);
  });
});
