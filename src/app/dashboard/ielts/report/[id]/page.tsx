import { and, desc, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import PageContainer from '@/components/layout/page-container';
import { IeltsReportView } from '@/features/ielts/components/ielts-report';
import { IeltsReportSchema, type IeltsStoredEvaluation } from '@/features/ielts/schemas';
import { getDb, schema } from '@/lib/db/client';

export const metadata = {
  title: 'IELTS Band Report'
};

type PageProps = { params: Promise<{ id: string }> };

export default async function IeltsReportPage(props: PageProps) {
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

  const [evaluation] = await db
    .select()
    .from(schema.evaluations)
    .where(and(eq(schema.evaluations.sessionId, id), eq(schema.evaluations.kind, 'ielts-report')))
    .orderBy(desc(schema.evaluations.createdAt))
    .limit(1);

  if (!evaluation) {
    notFound();
  }

  const parsed = IeltsReportSchema.safeParse(evaluation.data);
  if (!parsed.success) {
    notFound();
  }

  const rawData = evaluation.data as Partial<IeltsStoredEvaluation>;
  const report: IeltsStoredEvaluation = {
    ...parsed.data,
    overallBand: evaluation.overall ?? rawData.overallBand ?? 0,
    objectiveMetrics: rawData.objectiveMetrics ?? {
      avgWpm: 0,
      totalLongPauses: 0,
      avgWordsPerTurn: 0,
      part2DurationSec: 0
    },
    ...(rawData.pronunciationAssessment
      ? { pronunciationAssessment: rawData.pronunciationAssessment }
      : {})
  };

  return (
    <PageContainer
      pageTitle={`IELTS Report: ${session.title || 'Speaking Mock'}`}
      pageDescription='AI-estimated band breakdown across Fluency, Lexical Resource, Grammar and Pronunciation.'
    >
      <IeltsReportView report={report} sessionId={id} />
    </PageContainer>
  );
}
