import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const db = await getDb();
    const [sessions, turns, evaluations, vocab, presets, settings, usageDaily] = await Promise.all([
      db.select().from(schema.sessions),
      db.select().from(schema.turns),
      db.select().from(schema.evaluations),
      db.select().from(schema.vocab),
      db.select().from(schema.presets),
      db.select().from(schema.settings),
      db.select().from(schema.usageDaily)
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'Alo_Alo',
      data: {
        sessions,
        turns,
        evaluations,
        vocab,
        presets,
        settings,
        usageDaily
      }
    };

    return new Response(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="alo-alo-backup-${new Date().toISOString().slice(0, 10)}.json"`
      }
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to export data';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
