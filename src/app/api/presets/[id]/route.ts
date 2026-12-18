import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

const PatchPresetSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  config: z.record(z.string(), z.unknown()).optional()
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = PatchPresetSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: { message: 'Invalid preset update' } }, { status: 400 });
    }

    const db = await getDb();
    await db
      .update(schema.presets)
      .set({
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.config ? { config: parsed.data.config } : {}),
        updatedAt: new Date()
      })
      .where(eq(schema.presets.id, id));

    const [updated] = await db
      .select()
      .from(schema.presets)
      .where(eq(schema.presets.id, id))
      .limit(1);
    if (!updated) {
      return Response.json({ error: { message: 'Preset not found' } }, { status: 404 });
    }
    return Response.json(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update preset';
    return Response.json({ error: { message } }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const db = await getDb();
    await db.delete(schema.presets).where(eq(schema.presets.id, id));
    return Response.json({ ok: true, id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete preset';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
