import { desc } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

const CreateVocabSchema = z.object({
  term: z.string().trim().min(1, 'Term is required').max(120),
  meaning: z.string().trim().min(1, 'Meaning is required').max(300),
  example: z.string().trim().max(500).optional()
});

export async function GET(request: Request) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim().toLowerCase();

    let rows = await db.select().from(schema.vocab).orderBy(desc(schema.vocab.createdAt));
    if (search) {
      rows = rows.filter(
        (r) =>
          r.term.toLowerCase().includes(search) ||
          r.meaning.toLowerCase().includes(search) ||
          (r.example ?? '').toLowerCase().includes(search)
      );
    }

    return Response.json({
      items: rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString()
      }))
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load vocabulary';
    return Response.json({ error: { message } }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = CreateVocabSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: { message: parsed.error.issues.map((i) => i.message).join('; ') } },
        { status: 400 }
      );
    }

    const db = await getDb();
    const id = crypto.randomUUID();
    const now = new Date();
    await db.insert(schema.vocab).values({
      id,
      term: parsed.data.term,
      meaning: parsed.data.meaning,
      example: parsed.data.example || null,
      sourceSessionId: null,
      reviewCount: 0,
      createdAt: now
    });

    return Response.json(
      {
        id,
        term: parsed.data.term,
        meaning: parsed.data.meaning,
        example: parsed.data.example || null,
        reviewCount: 0,
        createdAt: now.toISOString()
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create vocabulary entry';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
