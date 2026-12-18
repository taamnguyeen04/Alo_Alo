import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { calculateOverallBand } from '@/features/ielts/band';
import { buildIeltsEvaluatorPrompt } from '@/features/ielts/prompts';
import {
  IeltsReportSchema,
  type IeltsSessionConfigStored,
  type IeltsStoredEvaluation
} from '@/features/ielts/schemas';
import { getProfileMarkdown } from '@/features/profile/api/data';
import { getSettings } from '@/features/settings/api/data';
import { aiErrorResponse, AiError, generateStructured } from '@/lib/ai';
import { getDb, schema } from '@/lib/db/client';
import { addDailyUsage } from '@/lib/usage';

export const runtime = 'nodejs';

const EvaluateRequestSchema = z.object({
  sessionId: z.string().min(1)
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = EvaluateRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, 'Missing sessionId');
    }

    const db = await getDb();
    const { sessionId } = parsed.data;
    const [session] = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.id, sessionId))
      .limit(1);

    if (!session || session.room !== 'ielts') {
      throw new AiError('BAD_REQUEST', 404, 'IELTS session not found');
    }

    const stored = session.config as unknown as IeltsSessionConfigStored | null;
    const turnRows = await db
      .select()
      .from(schema.turns)
      .where(eq(schema.turns.sessionId, sessionId))
      .orderBy(asc(schema.turns.idx));

    const userTurns = turnRows.filter((t) => t.role === 'user');
    let totalWords = 0;
    let totalSpeechMs = 0;
    let totalLongPauses = 0;
    let part2Ms = 0;

    for (const t of userTurns) {
      const m = t.metrics;
      totalWords += m?.wordCount ?? t.text.split(/\s+/).filter(Boolean).length;
      totalSpeechMs += m?.speechMs ?? 0;
      totalLongPauses += m?.longPauses ?? 0;
      if (t.part === 'p2') {
        part2Ms += m?.speechMs ?? 0;
      }
    }

    const objectiveMetrics = {
      avgWpm: totalSpeechMs > 0 ? Math.round(totalWords / (totalSpeechMs / 60_000)) : 0,
      totalLongPauses,
      avgWordsPerTurn: userTurns.length > 0 ? Math.round(totalWords / userTurns.length) : 0,
      part2DurationSec: Math.round(part2Ms / 1000)
    };

    const transcriptText = turnRows
      .map(
        (t) =>
          `[${(t.part || 'p1').toUpperCase()}] ${t.role === 'user' ? 'Candidate' : 'Examiner'}: ${t.text}`
      )
      .join('\n');

    const settings = await getSettings();
    const feedbackLanguage = stored?.testConfig.feedbackLanguage ?? settings['feedback.language'];
    const profile = getProfileMarkdown();

    const { system, prompt } = buildIeltsEvaluatorPrompt({
      feedbackLanguage,
      profile,
      transcriptText: transcriptText || '(No transcript recorded)',
      part1SampleQuestion:
        stored?.script.part1Topics[0]?.questions[0] ?? 'Tell me about your work or studies.',
      part2CueCardTitle:
        stored?.script.part23.cueCard.title ?? 'Describe a useful skill you learned.',
      objectiveMetrics
    });

    const generated = await generateStructured({
      schema: IeltsReportSchema,
      system,
      prompt,
      role: 'eval',
      maxOutputTokens: 3400
    });

    const report = generated.data;
    // Enforce cautious low-confidence flag on transcript-only pronunciation estimation
    report.criteria.pronunciation.confidence = 'low';

    // Always compute overall band deterministically in band.ts (never rely on LLM math)
    const overallBand = calculateOverallBand({
      fluencyCoherence: report.criteria.fluencyCoherence.band,
      lexicalResource: report.criteria.lexicalResource.band,
      grammaticalRangeAccuracy: report.criteria.grammaticalRangeAccuracy.band,
      pronunciation: report.criteria.pronunciation.band
    });

    const storedEval: IeltsStoredEvaluation = {
      ...report,
      overallBand,
      objectiveMetrics
    };

    const now = new Date();
    await db.insert(schema.evaluations).values({
      id: crypto.randomUUID(),
      sessionId,
      kind: 'ielts-report',
      overall: overallBand,
      data: storedEval as unknown as Record<string, unknown>,
      model: generated.model,
      createdAt: now
    });

    // Save useful expressions into vocab notebook (deduplicated)
    if (report.usefulExpressions.length > 0) {
      const existing = await db.select({ term: schema.vocab.term }).from(schema.vocab);
      const existingSet = new Set(existing.map((e) => e.term.toLowerCase().trim()));
      for (const expr of report.usefulExpressions) {
        const key = expr.expression.toLowerCase().trim();
        if (!key || existingSet.has(key)) continue;
        existingSet.add(key);
        await db.insert(schema.vocab).values({
          id: crypto.randomUUID(),
          term: expr.expression.trim(),
          meaning: expr.meaning.trim(),
          example: expr.example.trim(),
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

    if (generated.costUsd > 0) {
      await addDailyUsage({ room: 'ielts', costUsd: generated.costUsd });
    }

    return Response.json({
      sessionId,
      report: storedEval,
      overallBand,
      model: generated.model
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
