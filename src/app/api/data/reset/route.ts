import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

const ResetSchema = z.object({
  confirm: z.literal('DELETE')
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = ResetSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: { message: 'Type DELETE to confirm wiping all local data.' } },
        { status: 400 }
      );
    }

    const db = await getDb();
    await db.delete(schema.turns);
    await db.delete(schema.evaluations);
    await db.delete(schema.sessions);
    await db.delete(schema.vocab);
    await db.delete(schema.presets);
    await db.delete(schema.usageDaily);

    const recordingsDir = path.join(process.cwd(), 'data', 'recordings');
    const ttsCacheDir = path.join(process.cwd(), 'data', 'tts-cache');
    for (const dir of [recordingsDir, ttsCacheDir]) {
      if (fs.existsSync(/* turbopackIgnore: true */ dir)) {
        fs.rmSync(/* turbopackIgnore: true */ dir, { recursive: true, force: true });
      }
    }

    return Response.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to wipe local data';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
