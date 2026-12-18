import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getSettings } from '@/features/settings/api/data';
import { aiErrorResponse, AiError, generateStructured } from '@/lib/ai';
import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

const ReviewRequestSchema = z.object({
  vocabId: z.string().min(1),
  sentence: z.string().trim().min(1).max(500)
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
      throw new AiError('BAD_REQUEST', 400, 'Missing vocabId or sentence');
    }

    const db = await getDb();
    const [word] = await db
      .select()
      .from(schema.vocab)
      .where(eq(schema.vocab.id, parsed.data.vocabId))
      .limit(1);

    if (!word) {
      throw new AiError('BAD_REQUEST', 404, 'Vocabulary entry not found');
    }

    const settings = await getSettings();
    const lang = settings['feedback.language'] === 'vi' ? 'Vietnamese' : 'English';

    const generated = await generateStructured({
      schema: VocabReviewResultSchema,
      role: 'chat',
      system: `You are an English vocabulary coach checking whether a Vietnamese learner used the target English expression naturally and grammatically in a spoken sentence.
Write "feedback" concisely in ${lang}. Write "betterSentence" in natural spoken English.`,
      prompt: `Target term: "${word.term}" (meaning: ${word.meaning})
Learner's sentence: "${parsed.data.sentence}"
Return JSON { correct, usedTargetTerm, feedback, betterSentence }.`,
      maxOutputTokens: 400
    });

    await db
      .update(schema.vocab)
      .set({ reviewCount: sql`${schema.vocab.reviewCount} + 1` })
      .where(eq(schema.vocab.id, word.id));

    return Response.json({
      result: generated.data,
      reviewCount: word.reviewCount + 1
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
