import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getSettings } from '@/features/settings/api/data';
import { aiErrorResponse, AiError, generateStructured } from '@/lib/ai';
import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

const ReviewRequestSchema = z
  .object({
    vocabId: z.string().min(1).optional(),
    term: z.string().trim().min(1).max(160).optional(),
    meaning: z.string().trim().max(400).optional(),
    sentence: z.string().trim().min(1).max(500)
  })
  .refine((d) => Boolean(d.vocabId || d.term), {
    message: 'Missing vocabId or term'
  });

const VocabReviewResultSchema = z.object({
  correct: z.boolean(),
  usedTargetTerm: z.boolean(),
  feedback: z.string(),
  betterSentence: z.string()
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = ReviewRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, 'Missing vocabId/term or sentence');
    }

    let term = parsed.data.term ?? '';
    let meaning = parsed.data.meaning ?? '';
    let dbWord: { id: string; reviewCount: number } | null = null;

    if (parsed.data.vocabId) {
      const db = await getDb();
      const [word] = await db
        .select()
        .from(schema.vocab)
        .where(eq(schema.vocab.id, parsed.data.vocabId))
        .limit(1);

      if (!word) {
        throw new AiError('BAD_REQUEST', 404, 'Vocabulary entry not found');
      }
      term = word.term;
      meaning = word.meaning;
      dbWord = { id: word.id, reviewCount: word.reviewCount };
    }

    const settings = await getSettings();
    const lang = settings['feedback.language'] === 'vi' ? 'Vietnamese' : 'English';

    const generated = await generateStructured({
      schema: VocabReviewResultSchema,
      role: 'chat',
      system: `You are an English vocabulary coach checking whether a Vietnamese learner used the target English expression naturally and grammatically in a spoken sentence.
Write "feedback" concisely in ${lang}. Write "betterSentence" in natural spoken English.`,
      prompt: `Target term: "${term}"${meaning ? ` (meaning: ${meaning})` : ''}
Learner's sentence: "${parsed.data.sentence}"
Return JSON { correct, usedTargetTerm, feedback, betterSentence }.`,
      maxOutputTokens: 400
    });

    if (dbWord) {
      const db = await getDb();
      await db
        .update(schema.vocab)
        .set({ reviewCount: sql`${schema.vocab.reviewCount} + 1` })
        .where(eq(schema.vocab.id, dbWord.id));
    }

    return Response.json({
      result: generated.data,
      reviewCount: dbWord ? dbWord.reviewCount + 1 : undefined
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
