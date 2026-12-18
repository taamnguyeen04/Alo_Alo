import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getHistorySessions } from '@/features/history/api/data';
import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

const CreateSessionSchema = z.object({
  room: z.enum(['chill', 'interview', 'ielts']),
  title: z.string().trim().max(200).optional(),
  config: z.record(z.string(), z.unknown()).optional()
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const result = await getHistorySessions({
      page: Number(searchParams.get('page') ?? 1) || 1,
      limit: Number(searchParams.get('limit') ?? 20) || 20,
      search: searchParams.get('search') ?? undefined,
      rooms: searchParams.get('rooms') ?? searchParams.get('room') ?? undefined,
      from: searchParams.get('from') ?? undefined,
      to: searchParams.get('to') ?? undefined,
      sort: searchParams.get('sort') ?? undefined
    });
    return Response.json(result);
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
