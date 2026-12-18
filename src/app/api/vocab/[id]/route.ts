import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

const PatchVocabSchema = z.object({
  term: z.string().trim().min(1).max(120).optional(),
  meaning: z.string().trim().min(1).max(300).optional(),
  example: z.string().trim().max(500).nullable().optional()
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = PatchVocabSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: { message: 'Invalid vocabulary update' } }, { status: 400 });
    }

    const db = await getDb();
    await db
      .update(schema.vocab)
      .set({
        ...(parsed.data.term !== undefined ? { term: parsed.data.term } : {}),
        ...(parsed.data.meaning !== undefined ? { meaning: parsed.data.meaning } : {}),
        ...(parsed.data.example !== undefined ? { example: parsed.data.example } : {})
      })
      .where(eq(schema.vocab.id, id));

    const [updated] = await db.select().from(schema.vocab).where(eq(schema.vocab.id, id)).limit(1);
    if (!updated) {
      return Response.json({ error: { message: 'Word not found' } }, { status: 404 });
    }
    return Response.json({ ...updated, createdAt: updated.createdAt.toISOString() });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update word';
    return Response.json({ error: { message } }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const db = await getDb();
    await db.delete(schema.vocab).where(eq(schema.vocab.id, id));
    return Response.json({ ok: true, id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete word';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
