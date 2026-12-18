import { z } from 'zod';

export const InterviewConfigSchema = z.object({
  topics: z.array(z.string().min(1)).min(1, 'Pick at least one AI/ML topic'),
  level: z.enum(['intern', 'junior', 'mid', 'senior']),
  questionTypes: z
    .array(z.enum(['concept', 'practical', 'system-design', 'behavioral']))
    .min(1, 'Pick at least one question type'),
  questionCount: z.number().int().min(3).max(15),
  strictness: z.enum(['friendly', 'standard', 'strict']),
  feedbackLanguage: z.enum(['vi', 'en']),
  showPlanBeforeStart: z.boolean().default(false),
  customContext: z
    .object({
      jd: z.string().max(15000).optional(),
      cvText: z.string().max(15000).optional(),
      notes: z.string().max(15000).optional()
    })
    .default({})
});

export type InterviewConfig = z.infer<typeof InterviewConfigSchema>;

export const InterviewQuestionSchema = z.object({
  id: z.string(),
  topic: z.string(),
  type: z.enum(['concept', 'practical', 'system-design', 'behavioral']),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  question: z.string(),
  keyPoints: z.array(z.string()).min(2).max(6)
});

export type InterviewQuestion = z.infer<typeof InterviewQuestionSchema>;

export const QuestionPlanSchema = z.object({
  questions: z.array(InterviewQuestionSchema).min(1).max(15)
});

export type QuestionPlan = z.infer<typeof QuestionPlanSchema>;

export const TurnDecisionSchema = z.object({
  action: z.enum(['follow_up', 'next_question', 'give_hint', 'clarify', 'wrap_up']),
  say: z.string().max(400),
  answerQuality: z.enum(['strong', 'partial', 'weak', 'off_topic', 'no_answer']),
  coveredKeyPoints: z.array(z.string())
});

export type TurnDecision = z.infer<typeof TurnDecisionSchema>;

export const InterviewReportSchema = z.object({
  overall: z.object({
    technical: z.number().min(0).max(10),
    english: z.number().min(0).max(10),
    strengths: z.array(z.string()).max(3),
    improvements: z.array(z.string()).max(3)
  }),
  perQuestion: z.array(
    z.object({
      questionId: z.string(),
      technicalScore: z.number().min(0).max(10),
      coveredKeyPoints: z.array(z.string()),
      missingKeyPoints: z.array(z.string()),
      modelAnswer: z.string(),
      englishScore: z.number().min(0).max(10),
      englishNotes: z.string(),
      betterPhrasings: z
        .array(
          z.object({
            original: z.string(),
            improved: z.string()
          })
        )
        .max(3)
    })
  )
});

export type InterviewReport = z.infer<typeof InterviewReportSchema>;

export interface InterviewSessionConfigStored {
  interviewConfig: InterviewConfig;
  plan: QuestionPlan;
}

export function getMaxFollowUps(strictness: InterviewConfig['strictness']): number {
  if (strictness === 'friendly') return 1;
  if (strictness === 'strict') return 3;
  return 2;
}
