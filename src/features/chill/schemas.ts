import { z } from 'zod';

export const ChillSummarySchema = z.object({
  mistakes: z
    .array(
      z.object({
        said: z.string(),
        better: z.string(),
        why: z.string(),
        type: z.enum(['grammar', 'vocabulary', 'naturalness', 'word-choice'])
      })
    )
    .max(5),
  newWords: z
    .array(
      z.object({
        term: z.string(),
        meaning: z.string(),
        example: z.string()
      })
    )
    .max(8),
  highlights: z.array(z.string()).max(3),
  encouragement: z.string()
});

export type ChillSummary = z.infer<typeof ChillSummarySchema>;

export interface ChillTopic {
  id: string;
  category: string;
  title: string;
  starter: string;
}
