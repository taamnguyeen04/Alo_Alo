import fs from 'node:fs';
import path from 'node:path';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

const PatchSessionSchema = z.object({
  title: z.string().trim().max(200).optional(),
  status: z.enum(['active', 'completed', 'abandoned']).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  speakingMs: z.number().int().nonnegative().optional(),
  costUsd: z.number().nonnegative().optional(),
  ended: z.boolean().optional()
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const db = await getDb();

    const [session] = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.id, id))
      .limit(1);

    if (!session) {
      return Response.json({ error: { message: 'Session not found' } }, { status: 404 });
    }

    const [turnRows, evalRows] = await Promise.all([
      db
        .select()
        .from(schema.turns)
        .where(eq(schema.turns.sessionId, id))
        .orderBy(asc(schema.turns.idx)),
      db.select().from(schema.evaluations).where(eq(schema.evaluations.sessionId, id))
    ]);

    return Response.json({
      session,
      turns: turnRows,
      evaluations: evalRows
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load session';
    return Response.json({ error: { message } }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = PatchSessionSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: { message: parsed.error.issues.map((i) => i.message).join('; ') } },
        { status: 400 }
      );
    }

    const db = await getDb();
    const updates: Record<string, unknown> = {};
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.config !== undefined) updates.config = parsed.data.config;
    if (parsed.data.speakingMs !== undefined) updates.speakingMs = parsed.data.speakingMs;
    if (parsed.data.costUsd !== undefined) updates.costUsd = parsed.data.costUsd;
    if (
      parsed.data.ended ||
      parsed.data.status === 'completed' ||
      parsed.data.status === 'abandoned'
    ) {
      updates.endedAt = new Date();
    }

    await db.update(schema.sessions).set(updates).where(eq(schema.sessions.id, id));
    const [updated] = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.id, id))
      .limit(1);

    if (!updated) {
      return Response.json({ error: { message: 'Session not found' } }, { status: 404 });
    }
    return Response.json(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update session';
    return Response.json({ error: { message } }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const db = await getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.id, id));

    // Clean up recordings folder if present (safe single-segment check).
    if (/^[a-z0-9-]+$/i.test(id)) {
      const recDir = path.join(process.cwd(), 'data', 'recordings', id);
      if (fs.existsSync(recDir)) {
        fs.rmSync(recDir, { recursive: true, force: true });
      }
    }

    return Response.json({ ok: true, id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete session';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
