import type { PronunciationResult } from '@/lib/ai/pronunciation/types';
import type { IeltsReport } from './schemas';

/**
 * Rounds an IELTS Speaking average score to the nearest 0.5 band following the app convention:
 * fractional part >= 0.75 -> round up to next whole band,
 * fractional part >= 0.25 -> .5 band,
 * otherwise -> round down to whole band.
 */
export function roundIeltsBand(rawAverage: number): number {
  const clamped = Math.max(0, Math.min(9, rawAverage));
  const whole = Math.floor(clamped);
  const frac = Number((clamped - whole).toFixed(4));

  if (frac >= 0.75) {
    return Math.min(9, whole + 1);
  }
  if (frac >= 0.25) {
    return Math.min(9, whole + 0.5);
  }
  return whole;
}

export interface IeltsCriteriaBands {
  fluencyCoherence: number;
  lexicalResource: number;
  grammaticalRangeAccuracy: number;
  pronunciation: number;
}

export function calculateOverallBand(bands: IeltsCriteriaBands): number {
  const avg =
    (bands.fluencyCoherence +
      bands.lexicalResource +
      bands.grammaticalRangeAccuracy +
      bands.pronunciation) /
    4;
  return roundIeltsBand(avg);
}

/**
 * Integrates acoustic pronunciation assessment into an IELTS report, upgrading Pronunciation
 * confidence out of "low" and recalculating overallBand deterministically.
 */
export function applyPronunciationToIeltsReport(
  report: IeltsReport,
  pronunciation: PronunciationResult | null
): { report: IeltsReport; overallBand: number } {
  const nextPron = { ...report.criteria.pronunciation };

  if (pronunciation) {
    nextPron.confidence = pronunciation.confidence;
    if (pronunciation.confidence === 'high') {
      nextPron.band = pronunciation.suggestedBand;
    } else {
      nextPron.band = Math.max(
        0,
        Math.min(9, Math.round((nextPron.band + pronunciation.suggestedBand) / 2))
      );
    }
  } else {
    nextPron.confidence = 'low';
  }

  const mergedReport: IeltsReport = {
    ...report,
    criteria: {
      ...report.criteria,
      pronunciation: nextPron
    }
  };

  const overallBand = calculateOverallBand({
    fluencyCoherence: mergedReport.criteria.fluencyCoherence.band,
    lexicalResource: mergedReport.criteria.lexicalResource.band,
    grammaticalRangeAccuracy: mergedReport.criteria.grammaticalRangeAccuracy.band,
    pronunciation: mergedReport.criteria.pronunciation.band
  });

  return { report: mergedReport, overallBand };
}
