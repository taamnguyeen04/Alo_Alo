import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { buildChillSummarySystemPrompt } from '@/features/chill/prompts';
import { ChillSummarySchema, type ChillSummary } from '@/features/chill/schemas';
import { getSettings } from '@/features/settings/api/data';
import { aiErrorResponse, AiError, generateStructured } from '@/lib/ai';
import { getDb, schema } from '@/lib/db/client';
import { addDailyUsage } from '@/lib/usage';

export const runtime = 'nodejs';

const SummaryRequestSchema = z.object({
  sessionId: z.string().min(1)
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = SummaryRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, 'Thiếu sessionId để tóm tắt.');
    }

    const db = await getDb();
    const { sessionId } = parsed.data;
    const [session] = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.id, sessionId))
      .limit(1);

    if (!session) {
      throw new AiError('BAD_REQUEST', 404, 'Không tìm thấy phiên Chill.');
    }

    const turnRows = await db
      .select()
      .from(schema.turns)
      .where(eq(schema.turns.sessionId, sessionId))
      .orderBy(asc(schema.turns.idx));

    const userTurns = turnRows.filter((t) => t.role === 'user');
    const settings = await getSettings();
    const feedbackLang = settings['feedback.language'];

    let summary: ChillSummary;
    let modelUsed = 'none';
    let costUsd = 0;

    if (userTurns.length === 0) {
      summary = {
        mistakes: [],
        newWords: [],
        highlights: [],
        encouragement:
          feedbackLang === 'vi'
            ? 'Buổi này bạn chưa nói lượt nào. Hẹn gặp lại ở buổi sau nhé!'
            : 'No spoken turns recorded in this session yet. See you next time!'
      };
    } else {
      const transcriptText = turnRows
        .map((t) => `${t.role === 'user' ? 'Learner' : 'Alo'}: ${t.text}`)
        .join('\n');

      const generated = await generateStructured({
        schema: ChillSummarySchema,
        system: buildChillSummarySystemPrompt(feedbackLang),
        prompt: `Review this casual English conversation:\n\n${transcriptText}`,
        role: 'eval',
        maxOutputTokens: 1600
      });
      summary = generated.data;
      modelUsed = generated.model;
      costUsd = generated.costUsd;
    }

    const evalId = crypto.randomUUID();
    const now = new Date();
    await db.insert(schema.evaluations).values({
      id: evalId,
      sessionId,
      kind: 'chill-summary',
      overall: null,
      data: summary as unknown as Record<string, unknown>,
      model: modelUsed,
      createdAt: now
    });

    // Save suggested new words into vocab table (avoid exact case-insensitive duplicates).
    if (summary.newWords.length > 0) {
      const existing = await db.select({ term: schema.vocab.term }).from(schema.vocab);
      const existingLower = new Set(existing.map((e) => e.term.toLowerCase().trim()));
      for (const word of summary.newWords) {
        const key = word.term.toLowerCase().trim();
        if (!key || existingLower.has(key)) continue;
        existingLower.add(key);
        await db.insert(schema.vocab).values({
          id: crypto.randomUUID(),
          term: word.term.trim(),
          meaning: word.meaning.trim(),
          example: word.example.trim(),
          sourceSessionId: sessionId,
          reviewCount: 0,
          createdAt: now
        });
      }
    }

    await db
      .update(schema.sessions)
      .set({
        status: 'completed',
        endedAt: now
      })
      .where(eq(schema.sessions.id, sessionId));

    if (costUsd > 0) {
      await addDailyUsage({ room: 'chill', costUsd });
    }

    return Response.json({
      sessionId,
      summary,
      model: modelUsed
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
