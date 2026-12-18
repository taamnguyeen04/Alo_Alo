import { eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import PageContainer from '@/components/layout/page-container';
import { InterviewRoom } from '@/features/interview/components/interview-room';
import type { InterviewSessionConfigStored } from '@/features/interview/schemas';
import { getDb, schema } from '@/lib/db/client';

export const metadata = {
  title: 'Interview Session'
};

type PageProps = { params: Promise<{ id: string }> };

export default async function InterviewSessionPage(props: PageProps) {
  const { id } = await props.params;
  const db = await getDb();
  const [session] = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.id, id))
    .limit(1);

  if (!session || session.room !== 'interview') {
    notFound();
  }

  const stored = session.config as unknown as InterviewSessionConfigStored | null;
  if (!stored?.interviewConfig || !stored?.plan) {
    notFound();
  }

  return (
    <PageContainer
      pageTitle={session.title || 'AI Technical Interview'}
      pageDescription='Answer verbally as you would in a live engineering interview.'
    >
      <InterviewRoom sessionId={session.id} config={stored.interviewConfig} plan={stored.plan} />
    </PageContainer>
  );
}
