import { desc, eq } from 'drizzle-orm';
import PageContainer from '@/components/layout/page-container';
import { IeltsLobby } from '@/features/ielts/components/ielts-lobby';
import { getDb, schema } from '@/lib/db/client';

export const metadata = {
  title: 'IELTS Room'
};

export default async function IeltsRoomPage() {
  const db = await getDb();
  const recentRows = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.room, 'ielts'))
    .orderBy(desc(schema.sessions.startedAt))
    .limit(6);

  const evalRows = await db
    .select({
      sessionId: schema.evaluations.sessionId,
      overall: schema.evaluations.overall
    })
    .from(schema.evaluations)
    .where(eq(schema.evaluations.kind, 'ielts-report'));

  const evalMap = new Map(evalRows.map((r) => [r.sessionId, r.overall]));

  const recentSessions = recentRows
    .filter((r) => evalMap.has(r.id))
    .map((r) => ({
      id: r.id,
      title: r.title,
      startedAt: r.startedAt.toISOString(),
      overallBand: evalMap.get(r.id) ?? null
    }));

  return (
    <PageContainer
      pageTitle='IELTS Room'
      pageDescription='Timed IELTS Speaking mock test (Parts 1, 2 and 3) with four-criterion band estimation.'
    >
      <IeltsLobby recentSessions={recentSessions} />
    </PageContainer>
  );
}
