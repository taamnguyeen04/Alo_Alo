import { and, asc, desc, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import PageContainer from '@/components/layout/page-container';
import { InterviewReportView } from '@/features/interview/components/interview-report';
import {
  InterviewReportSchema,
  type InterviewSessionConfigStored
} from '@/features/interview/schemas';
import { getDb, schema } from '@/lib/db/client';

export const metadata = {
  title: 'Interview Report'
};

type PageProps = { params: Promise<{ id: string }> };

export default async function InterviewReportPage(props: PageProps) {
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

  const [evaluation] = await db
    .select()
    .from(schema.evaluations)
    .where(
      and(eq(schema.evaluations.sessionId, id), eq(schema.evaluations.kind, 'interview-report'))
    )
    .orderBy(desc(schema.evaluations.createdAt))
    .limit(1);

  const parsedReport = evaluation ? InterviewReportSchema.safeParse(evaluation.data) : null;
  if (!parsedReport?.success) {
    notFound();
  }

  const stored = session.config as unknown as InterviewSessionConfigStored | null;
  const turnRows = await db
    .select()
    .from(schema.turns)
    .where(eq(schema.turns.sessionId, id))
    .orderBy(asc(schema.turns.idx));

  const turnsByQuestion: Record<string, Array<{ role: string; text: string }>> = {};
  for (const t of turnRows) {
    if (!t.part) continue;
    if (!turnsByQuestion[t.part]) turnsByQuestion[t.part] = [];
    turnsByQuestion[t.part]!.push({ role: t.role, text: t.text });
  }

  return (
    <PageContainer
      pageTitle={`Report: ${session.title || 'AI Technical Interview'}`}
      pageDescription='Dual-axis evaluation of Technical Knowledge and English Communication.'
    >
      <InterviewReportView
        report={parsedReport.data}
        questions={stored?.plan.questions ?? []}
        config={stored?.interviewConfig}
        turnsByQuestion={turnsByQuestion}
      />
    </PageContainer>
  );
}
