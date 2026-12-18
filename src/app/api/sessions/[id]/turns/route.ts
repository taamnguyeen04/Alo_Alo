import fs from 'node:fs';
import path from 'node:path';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getSettings } from '@/features/settings/api/data';
import { getDb, schema } from '@/lib/db/client';
import type { TurnMetrics } from '@/lib/db/schema';
import { addDailyUsage } from '@/lib/usage';

export const runtime = 'nodejs';

const TurnMetricsSchema = z.object({
  speechMs: z.number().nonnegative(),
  wordCount: z.number().int().nonnegative(),
  wpm: z.number().nonnegative(),
  longPauses: z.number().int().nonnegative(),
  sttMs: z.number().nonnegative().optional(),
  llmMs: z.number().nonnegative().optional(),
  ttsMs: z.number().nonnegative().optional()
});

const CreateTurnSchema = z.object({
  role: z.enum(['user', 'assistant', 'system']),
  text: z.string().min(1).max(10000),
  part: z.string().max(40).optional(),
  metrics: TurnMetricsSchema.optional(),
  costUsd: z.number().nonnegative().optional(),
  audioBase64: z.string().optional()
});

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id: sessionId } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = CreateTurnSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: { message: parsed.error.issues.map((i) => i.message).join('; ') } },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [session] = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.id, sessionId))
      .limit(1);

    if (!session) {
      return Response.json({ error: { message: 'Session not found' } }, { status: 404 });
    }

    const [countRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.turns)
      .where(eq(schema.turns.sessionId, sessionId));
    const idx = Number(countRow?.count ?? 0);

    let audioPath: string | null = null;
    if (parsed.data.audioBase64 && /^[a-z0-9-]+$/i.test(sessionId)) {
      const currentSettings = await getSettings();
      const shouldStoreForPronunciation =
        session.room === 'ielts' &&
        parsed.data.role === 'user' &&
        currentSettings['pronunciation.provider'] !== 'off';
      if (currentSettings['recordings.keep'] || shouldStoreForPronunciation) {
        const dir = path.join(process.cwd(), 'data', 'recordings', sessionId);
        fs.mkdirSync(/* turbopackIgnore: true */ dir, { recursive: true });
        const fileName = `${idx}.wav`;
        fs.writeFileSync(
          /* turbopackIgnore: true */ path.join(dir, fileName),
          Buffer.from(parsed.data.audioBase64, 'base64')
        );
        audioPath = `recordings/${sessionId}/${fileName}`;
      }
    }

    const turnId = crypto.randomUUID();
    const createdAt = new Date();
    const metrics: TurnMetrics | null = parsed.data.metrics ?? null;

    await db.insert(schema.turns).values({
      id: turnId,
      sessionId,
      idx,
      role: parsed.data.role,
      text: parsed.data.text,
      part: parsed.data.part ?? null,
      audioPath,
      metrics,
      createdAt
    });

    const speechMs = parsed.data.role === 'user' ? Math.round(metrics?.speechMs ?? 0) : 0;
    const costUsd = parsed.data.costUsd ?? 0;

    if (speechMs > 0 || costUsd > 0) {
      await db
        .update(schema.sessions)
        .set({
          speakingMs: sql`${schema.sessions.speakingMs} + ${speechMs}`,
          costUsd: sql`${schema.sessions.costUsd} + ${costUsd}`
        })
        .where(eq(schema.sessions.id, sessionId));

      await addDailyUsage({
        room: session.room,
        speakingSeconds: Math.round(speechMs / 1000),
        costUsd
      });
    }

    return Response.json({ id: turnId, idx, audioPath }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save turn';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
