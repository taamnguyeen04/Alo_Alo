import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { buildInterviewEvaluatePrompt } from '@/features/interview/prompts';
import {
  InterviewReportSchema,
  type InterviewSessionConfigStored
} from '@/features/interview/schemas';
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

    if (!session || session.room !== 'interview') {
      throw new AiError('BAD_REQUEST', 404, 'Interview session not found');
    }

    const stored = session.config as unknown as InterviewSessionConfigStored | null;
    if (!stored?.interviewConfig || !stored?.plan) {
      throw new AiError('BAD_REQUEST', 400, 'Session is missing interview plan');
    }

    const turnRows = await db
      .select()
      .from(schema.turns)
      .where(eq(schema.turns.sessionId, sessionId))
      .orderBy(asc(schema.turns.idx));

    const transcriptByQuestion = stored.plan.questions.map((q) => {
      const qTurns = turnRows
        .filter((t) => t.part === q.id)
        .map((t) => `${t.role === 'user' ? 'Candidate' : 'Interviewer'}: ${t.text}`);
      return { questionId: q.id, question: q.question, turns: qTurns };
    });

    const { system, prompt } = buildInterviewEvaluatePrompt({
      config: stored.interviewConfig,
      questions: stored.plan.questions,
      transcriptByQuestion
    });

    const generated = await generateStructured({
      schema: InterviewReportSchema,
      system,
      prompt,
      role: 'eval',
      maxOutputTokens: 3200
    });

    const report = generated.data;
    const overallScore = Number(
      ((report.overall.technical + report.overall.english) / 2).toFixed(1)
    );
    const now = new Date();

    await db.insert(schema.evaluations).values({
      id: crypto.randomUUID(),
      sessionId,
      kind: 'interview-report',
      overall: overallScore,
      data: report as unknown as Record<string, unknown>,
      model: generated.model,
      createdAt: now
    });

    await db
      .update(schema.sessions)
      .set({
        status: 'completed',
        endedAt: now
      })
      .where(eq(schema.sessions.id, sessionId));

    if (generated.costUsd > 0) {
      await addDailyUsage({ room: 'interview', costUsd: generated.costUsd });
    }

    return Response.json({
      sessionId,
      report,
      overall: overallScore,
      model: generated.model
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
