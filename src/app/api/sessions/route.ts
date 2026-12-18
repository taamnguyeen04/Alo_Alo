import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

const CreateSessionSchema = z.object({
  room: z.enum(['chill', 'interview', 'ielts']),
  title: z.string().trim().max(200).optional(),
  config: z.record(z.string(), z.unknown()).optional()
});

export async function GET(request: Request) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const room = searchParams.get('room');
    const search = searchParams.get('search')?.trim().toLowerCase();
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') ?? 20) || 20));

    const conditions = [];
    if (room === 'chill' || room === 'interview' || room === 'ielts') {
      conditions.push(eq(schema.sessions.room, room));
    }
    if (from) {
      const d = new Date(from);
      if (!Number.isNaN(d.getTime())) conditions.push(gte(schema.sessions.startedAt, d));
    }
    if (to) {
      const d = new Date(to);
      if (!Number.isNaN(d.getTime())) conditions.push(lte(schema.sessions.startedAt, d));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const allRows = await db
      .select()
      .from(schema.sessions)
      .where(whereClause)
      .orderBy(desc(schema.sessions.startedAt));

    const evalRows = await db
      .select({
        sessionId: schema.evaluations.sessionId,
        overall: schema.evaluations.overall,
        kind: schema.evaluations.kind
      })
      .from(schema.evaluations);

    const evalBySession = new Map<string, { overall: number | null; kind: string }>();
    for (const ev of evalRows) {
      evalBySession.set(ev.sessionId, { overall: ev.overall, kind: ev.kind });
    }

    let enriched = allRows.map((row) => ({
      ...row,
      evaluationOverall: evalBySession.get(row.id)?.overall ?? null,
      evaluationKind: evalBySession.get(row.id)?.kind ?? null
    }));

    if (search) {
      enriched = enriched.filter(
        (r) =>
          (r.title ?? '').toLowerCase().includes(search) || r.room.toLowerCase().includes(search)
      );
    }

    const total = enriched.length;
    const offset = (page - 1) * limit;
    const items = enriched.slice(offset, offset + limit);

    return Response.json({
      items,
      total_items: total,
      page,
      limit
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to list sessions';
    return Response.json({ error: { message } }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = CreateSessionSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: { message: parsed.error.issues.map((i) => i.message).join('; ') } },
        { status: 400 }
      );
    }

    const db = await getDb();
    const id = crypto.randomUUID();
    const startedAt = new Date();

    await db.insert(schema.sessions).values({
      id,
      room: parsed.data.room,
      title: parsed.data.title || `${parsed.data.room.toUpperCase()} session`,
      config: parsed.data.config ?? null,
      status: 'active',
      startedAt,
      speakingMs: 0,
      costUsd: 0
    });

    // Touch count query to ensure statement flushed cleanly
    await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.sessions)
      .where(eq(schema.sessions.id, id));

    return Response.json(
      {
        id,
        room: parsed.data.room,
        title: parsed.data.title || `${parsed.data.room.toUpperCase()} session`,
        status: 'active',
        startedAt: startedAt.toISOString()
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create session';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
