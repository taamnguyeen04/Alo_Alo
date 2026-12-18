import { asc, desc, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import PageContainer from '@/components/layout/page-container';
import { ChillSummarySchema, type ChillSummary } from '@/features/chill/schemas';
import { SessionDetailView } from '@/features/history/components/session-detail-view';
import { IeltsReportSchema, type IeltsStoredEvaluation } from '@/features/ielts/schemas';
import {
  InterviewReportSchema,
  type InterviewSessionConfigStored
} from '@/features/interview/schemas';
import { getDb, schema } from '@/lib/db/client';

export const metadata = {
  title: 'Session Details'
};

type PageProps = { params: Promise<{ id: string }> };

export default async function HistoryDetailPage(props: PageProps) {
  const { id } = await props.params;
  const db = await getDb();

  const [session] = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.id, id))
    .limit(1);

  if (!session) {
    notFound();
  }

  const [turnRows, evalRows] = await Promise.all([
    db
      .select()
      .from(schema.turns)
      .where(eq(schema.turns.sessionId, id))
      .orderBy(asc(schema.turns.idx)),
    db
      .select()
      .from(schema.evaluations)
      .where(eq(schema.evaluations.sessionId, id))
      .orderBy(desc(schema.evaluations.createdAt))
  ]);

  const latestEval = evalRows[0];
  let chillSummary: ChillSummary | undefined;
  let interviewData:
    | {
        report: ReturnType<typeof InterviewReportSchema.parse>;
        questions: InterviewSessionConfigStored['plan']['questions'];
        config?: InterviewSessionConfigStored['interviewConfig'];
        turnsByQuestion: Record<string, Array<{ role: string; text: string }>>;
      }
    | undefined;
  let ieltsReport: IeltsStoredEvaluation | undefined;

  if (latestEval?.kind === 'chill-summary') {
    const parsed = ChillSummarySchema.safeParse(latestEval.data);
    if (parsed.success) chillSummary = parsed.data;
  } else if (latestEval?.kind === 'interview-report') {
    const parsed = InterviewReportSchema.safeParse(latestEval.data);
    if (parsed.success) {
      const stored = session.config as unknown as InterviewSessionConfigStored | null;
      const turnsByQuestion: Record<string, Array<{ role: string; text: string }>> = {};
      for (const t of turnRows) {
        if (!t.part) continue;
        if (!turnsByQuestion[t.part]) turnsByQuestion[t.part] = [];
        turnsByQuestion[t.part]!.push({ role: t.role, text: t.text });
      }
      interviewData = {
        report: parsed.data,
        questions: stored?.plan.questions ?? [],
        config: stored?.interviewConfig,
        turnsByQuestion
      };
    }
  } else if (latestEval?.kind === 'ielts-report') {
    const parsed = IeltsReportSchema.safeParse(latestEval.data);
    if (parsed.success) {
      const raw = latestEval.data as Partial<IeltsStoredEvaluation>;
      ieltsReport = {
        ...parsed.data,
        overallBand: latestEval.overall ?? raw.overallBand ?? 0,
        objectiveMetrics: raw.objectiveMetrics ?? {
          avgWpm: 0,
          totalLongPauses: 0,
          avgWordsPerTurn: 0,
          part2DurationSec: 0
        },
        ...(raw.pronunciationAssessment
          ? { pronunciationAssessment: raw.pronunciationAssessment }
          : {})
      };
    }
  }

  return (
    <PageContainer
      pageTitle={session.title || `${session.room.toUpperCase()} Session`}
      pageDescription='Full conversation transcript, saved recordings and evaluation breakdown.'
    >
      <SessionDetailView
        session={{
          id: session.id,
          room: session.room,
          title: session.title,
          status: session.status,
          startedAt: session.startedAt.toISOString(),
          speakingMs: session.speakingMs,
          costUsd: session.costUsd
        }}
        turns={turnRows.map((t) => ({
          id: t.id,
          idx: t.idx,
          role: t.role,
          text: t.text,
          part: t.part,
          audioPath: t.audioPath,
          createdAt: t.createdAt.toISOString()
        }))}
        chillSummary={chillSummary}
        interviewData={interviewData}
        ieltsReport={ieltsReport}
      />
    </PageContainer>
  );
}
