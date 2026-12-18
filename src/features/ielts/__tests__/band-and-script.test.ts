import { describe, expect, it } from 'vitest';
import { calculateOverallBand, roundIeltsBand } from '../band';
import { buildIeltsTestScript } from '../test-script';
import rawExaminer from '../../../../content/ielts/examiner.json';
import rawPart1 from '../../../../content/ielts/part1.json';
import rawPart23 from '../../../../content/ielts/part23.json';
import type { IeltsExaminerLines, IeltsPart1Topic, IeltsPart23Entry } from '../schemas';

describe('IELTS band rounding', () => {
  it('rounds .25 up to .5, .75 up to next whole band, and lower fractions down', () => {
    expect(roundIeltsBand(6.0)).toBe(6.0);
    expect(roundIeltsBand(6.125)).toBe(6.0);
    expect(roundIeltsBand(6.25)).toBe(6.5);
    expect(roundIeltsBand(6.5)).toBe(6.5);
    expect(roundIeltsBand(6.625)).toBe(6.5);
    expect(roundIeltsBand(6.75)).toBe(7.0);
    expect(roundIeltsBand(8.875)).toBe(9.0);
  });

  it('averages all 4 criteria equally and rounds properly', () => {
    expect(
      calculateOverallBand({
        fluencyCoherence: 6,
        lexicalResource: 7,
        grammaticalRangeAccuracy: 6,
        pronunciation: 6
      })
    ).toBe(6.5); // 25/4 = 6.25 -> 6.5

    expect(
      calculateOverallBand({
        fluencyCoherence: 7,
        lexicalResource: 7,
        grammaticalRangeAccuracy: 7,
        pronunciation: 6
      })
    ).toBe(7.0); // 27/4 = 6.75 -> 7.0
  });
});

describe('buildIeltsTestScript', () => {
  const part1Bank = rawPart1 as IeltsPart1Topic[];
  const part23Bank = rawPart23 as IeltsPart23Entry[];
  const examiner = rawExaminer as IeltsExaminerLines;

  it('includes 1 core topic + 2 other Part 1 topics and avoids recent cue cards', () => {
    expect(part1Bank.length).toBeGreaterThanOrEqual(20);
    expect(part23Bank.length).toBeGreaterThanOrEqual(15);

    const recentCueIds = part23Bank.slice(0, 10).map((c) => c.id);
    const script = buildIeltsTestScript({
      mode: 'full',
      examiner,
      part1Bank,
      part23Bank,
      recentCueCardIds: recentCueIds,
      random: () => 0.1
    });

    expect(script.part1Topics).toHaveLength(3);
    expect(script.part1Topics[0]?.core).toBe(true);
    expect(recentCueIds).not.toContain(script.part23.id);
  });
});
