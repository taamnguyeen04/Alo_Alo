import { z } from 'zod';
import type { PronunciationResult } from '@/lib/ai/pronunciation/types';

export const IeltsTestModeSchema = z.enum(['full', 'part1', 'part2', 'part3']);
export type IeltsTestMode = z.infer<typeof IeltsTestModeSchema>;

export const IeltsTestConfigSchema = z.object({
  mode: IeltsTestModeSchema.default('full'),
  feedbackLanguage: z.enum(['vi', 'en']).default('vi')
});
export type IeltsTestConfig = z.infer<typeof IeltsTestConfigSchema>;

export interface IeltsPart1Topic {
  id: string;
  topic: string;
  core?: boolean;
  questions: string[];
}

export interface IeltsCueCard {
  title: string;
  bullets: string[];
  explain: string;
}

export interface IeltsPart23Entry {
  id: string;
  cueCard: IeltsCueCard;
  roundingOff: string[];
  part3: Array<{
    theme: string;
    questions: string[];
  }>;
}

export interface IeltsExaminerLines {
  intro: string;
  askName: string;
  part1Start: string;
  part1Transition: string;
  part2Intro: string;
  part2SpeakNow: string;
  part2Stop: string;
  part3Intro: string;
  ending: string;
}

export interface IeltsTestScript {
  mode: IeltsTestMode;
  examiner: IeltsExaminerLines;
  part1Topics: IeltsPart1Topic[];
  part23: IeltsPart23Entry;
}

export const IeltsPart3TurnSchema = z.object({
  action: z.enum(['follow_up', 'next']),
  say: z.string().max(180)
});
export type IeltsPart3TurnDecision = z.infer<typeof IeltsPart3TurnSchema>;

const CriterionSchema = z.object({
  band: z.number().int().min(0).max(9),
  justification: z.string(),
  evidence: z.array(z.string()).min(1).max(4),
  nextSteps: z.array(z.string()).min(1).max(3),
  confidence: z.enum(['low', 'medium', 'high'])
});

export const IeltsReportSchema = z.object({
  criteria: z.object({
    fluencyCoherence: CriterionSchema,
    lexicalResource: CriterionSchema,
    grammaticalRangeAccuracy: CriterionSchema,
    pronunciation: CriterionSchema
  }),
  correctedTranscript: z.array(
    z.object({
      part: z.enum(['p1', 'p2', 'p3']),
      original: z.string(),
      corrected: z.string()
    })
  ),
  usefulExpressions: z
    .array(
      z.object({
        expression: z.string(),
        meaning: z.string(),
        example: z.string()
      })
    )
    .max(10),
  sampleAnswers: z.object({
    part1: z.object({
      question: z.string(),
      answer: z.string()
    }),
    part2: z.string()
  }),
  summary: z.string()
});

export type IeltsReport = z.infer<typeof IeltsReportSchema>;

export interface IeltsStoredEvaluation extends IeltsReport {
  overallBand: number;
  objectiveMetrics: {
    avgWpm: number;
    totalLongPauses: number;
    avgWordsPerTurn: number;
    part2DurationSec: number;
  };
  pronunciationAssessment?: PronunciationResult;
}

export interface IeltsSessionConfigStored {
  testConfig: IeltsTestConfig;
  script: IeltsTestScript;
}
