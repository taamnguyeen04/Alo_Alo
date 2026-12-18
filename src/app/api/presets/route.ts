import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db/client';
import seedInterviewPresets from '../../../../content/interview/presets.json';

export const runtime = 'nodejs';

const CreatePresetSchema = z.object({
  room: z.enum(['interview', 'ielts', 'chill']),
  name: z.string().trim().min(1, 'Preset name is required').max(80),
  config: z.record(z.string(), z.unknown())
});

async function ensureInterviewSeeds() {
  const db = await getDb();
  const existing = await db
    .select({ id: schema.presets.id })
    .from(schema.presets)
    .where(eq(schema.presets.room, 'interview'))
    .limit(1);

  if (existing.length > 0) return;

  const now = new Date();
  for (const item of seedInterviewPresets) {
    await db.insert(schema.presets).values({
      id: crypto.randomUUID(),
      room: 'interview',
      name: item.name,
      config: item.config as unknown as Record<string, unknown>,
      createdAt: now,
      updatedAt: now
    });
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const room = searchParams.get('room');
    if (!room || room === 'interview') {
      await ensureInterviewSeeds();
    }

    const db = await getDb();
    const rows =
      room === 'interview' || room === 'ielts' || room === 'chill'
        ? await db
            .select()
            .from(schema.presets)
            .where(eq(schema.presets.room, room))
            .orderBy(desc(schema.presets.updatedAt))
        : await db.select().from(schema.presets).orderBy(desc(schema.presets.updatedAt));

    return Response.json({ items: rows });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load presets';
    return Response.json({ error: { message } }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = CreatePresetSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: { message: parsed.error.issues.map((i) => i.message).join('; ') } },
        { status: 400 }
      );
    }

    const db = await getDb();
    const id = crypto.randomUUID();
    const now = new Date();
    const row = {
      id,
      room: parsed.data.room,
      name: parsed.data.name,
      config: parsed.data.config,
      createdAt: now,
      updatedAt: now
    };
    await db.insert(schema.presets).values(row);
    return Response.json(row, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create preset';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
