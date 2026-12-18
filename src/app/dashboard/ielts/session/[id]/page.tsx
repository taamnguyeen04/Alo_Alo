import { eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import PageContainer from '@/components/layout/page-container';
import { IeltsRoom } from '@/features/ielts/components/ielts-room';
import type { IeltsSessionConfigStored } from '@/features/ielts/schemas';
import { getDb, schema } from '@/lib/db/client';

export const metadata = {
  title: 'IELTS Speaking Exam'
};

type PageProps = { params: Promise<{ id: string }> };

export default async function IeltsSessionPage(props: PageProps) {
  const { id } = await props.params;
  const db = await getDb();
  const [session] = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.id, id))
    .limit(1);

  if (!session || session.room !== 'ielts') {
    notFound();
  }

  const stored = session.config as unknown as IeltsSessionConfigStored | null;
  if (!stored?.script) {
    notFound();
  }

  return (
    <PageContainer
      pageTitle={session.title || 'IELTS Speaking Mock Test'}
      pageDescription='Neutral timed speaking exam — band feedback appears once the test concludes.'
    >
      <IeltsRoom sessionId={session.id} script={stored.script} />
    </PageContainer>
  );
}
