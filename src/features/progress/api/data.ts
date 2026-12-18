import 'server-only';
import { asc, desc } from 'drizzle-orm';
import { ChillSummarySchema } from '@/features/chill/schemas';
import { IeltsReportSchema, type IeltsStoredEvaluation } from '@/features/ielts/schemas';
import {
  InterviewReportSchema,
  type InterviewSessionConfigStored
} from '@/features/interview/schemas';
import { getDb, schema } from '@/lib/db/client';
import { getVietnamDateKey } from '@/lib/usage';

export interface OverviewAnalytics {
  kpis: {
    speakingMinutesThisWeek: number;
    streakDays: number;
    latestIeltsBand: number | null;
    avgInterviewScore: number | null;
    monthCostUsd: number;
    totalSessions: number;
  };
  dailySpeaking14d: Array<{
    date: string;
    label: string;
    chill: number;
    interview: number;
    ielts: number;
  }>;
  ieltsTrend: Array<{
    date: string;
    overall: number;
    fluency: number;
    lexical: number;
    grammar: number;
    pronunciation: number;
  }>;
  interviewByTopic: Array<{
    topic: string;
    avgTechnical: number;
    count: number;
  }>;
  topMistakes: Array<{
    type: string;
    example: string;
    better: string;
    why: string;
    count: number;
  }>;
}

function getPastDateKeys(days: number): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    keys.push(getVietnamDateKey(d));
  }
  return keys;
}

function computeStreak(activeDates: Set<string>): number {
  const today = new Date();
  const todayKey = getVietnamDateKey(today);
  const yesterdayKey = getVietnamDateKey(new Date(today.getTime() - 86_400_000));
  let cursor = activeDates.has(todayKey)
    ? today
    : activeDates.has(yesterdayKey)
      ? new Date(today.getTime() - 86_400_000)
      : null;
  if (!cursor) return 0;

  let streak = 0;
  while (activeDates.has(getVietnamDateKey(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 86_400_000);
  }
  return streak;
}

export async function getOverviewAnalytics(): Promise<OverviewAnalytics> {
  const db = await getDb();
  const [allSessions, allEvals, allUsage] = await Promise.all([
    db.select().from(schema.sessions).orderBy(desc(schema.sessions.startedAt)),
    db.select().from(schema.evaluations).orderBy(asc(schema.evaluations.createdAt)),
    db.select().from(schema.usageDaily)
  ]);

  const last7Keys = new Set(getPastDateKeys(7));
  const last14Keys = getPastDateKeys(14);
  const currentMonthPrefix = getVietnamDateKey().slice(0, 7);

  let weekSpeakingSec = 0;
  let monthCostUsd = 0;
  const activeDates = new Set<string>();
  const usageByDateRoom = new Map<string, { chill: number; interview: number; ielts: number }>();

  for (const key of last14Keys) {
    usageByDateRoom.set(key, { chill: 0, interview: 0, ielts: 0 });
  }

  for (const row of allUsage) {
    if (row.speakingSeconds > 0) activeDates.add(row.date);
    if (last7Keys.has(row.date)) weekSpeakingSec += row.speakingSeconds;
    if (row.date.startsWith(currentMonthPrefix)) monthCostUsd += row.costUsd;

    const bucket = usageByDateRoom.get(row.date);
    if (bucket && (row.room === 'chill' || row.room === 'interview' || row.room === 'ielts')) {
      bucket[row.room] += Number((row.speakingSeconds / 60).toFixed(1));
    }
  }

  for (const s of allSessions) {
    activeDates.add(getVietnamDateKey(s.startedAt));
  }

  const dailySpeaking14d = last14Keys.map((date) => {
    const b = usageByDateRoom.get(date) ?? { chill: 0, interview: 0, ielts: 0 };
    return {
      date,
      label: date.slice(5),
      ...b
    };
  });

  // IELTS trend
  const ieltsTrend: OverviewAnalytics['ieltsTrend'] = [];
  let latestIeltsBand: number | null = null;

  // Interview by topic
  const sessionMap = new Map(allSessions.map((s) => [s.id, s]));
  const topicTotals = new Map<string, { sum: number; count: number }>();
  let interviewOverallSum = 0;
  let interviewOverallCount = 0;

  // Top recurring mistakes (from chill-summary & ielts correctedTranscript)
  const mistakeBuckets = new Map<
    string,
    { type: string; example: string; better: string; why: string; count: number }
  >();

  for (const ev of allEvals) {
    if (ev.kind === 'ielts-report') {
      const parsed = IeltsReportSchema.safeParse(ev.data);
      if (parsed.success) {
        const overall = ev.overall ?? (ev.data as Partial<IeltsStoredEvaluation>).overallBand ?? 0;
        latestIeltsBand = overall;
        ieltsTrend.push({
          date: getVietnamDateKey(ev.createdAt).slice(5),
          overall,
          fluency: parsed.data.criteria.fluencyCoherence.band,
          lexical: parsed.data.criteria.lexicalResource.band,
          grammar: parsed.data.criteria.grammaticalRangeAccuracy.band,
          pronunciation: parsed.data.criteria.pronunciation.band
        });

        for (const item of parsed.data.correctedTranscript) {
          const key = `ielts:${item.original.toLowerCase().trim().slice(0, 48)}`;
          const prev = mistakeBuckets.get(key);
          if (prev) {
            prev.count += 1;
          } else {
            mistakeBuckets.set(key, {
              type: `IELTS ${item.part.toUpperCase()}`,
              example: item.original,
              better: item.corrected,
              why: 'Corrected from IELTS Speaking transcript',
              count: 1
            });
          }
        }
      }
    } else if (ev.kind === 'interview-report') {
      const parsed = InterviewReportSchema.safeParse(ev.data);
      if (parsed.success) {
        const overall =
          ev.overall ?? (parsed.data.overall.technical + parsed.data.overall.english) / 2;
        interviewOverallSum += overall;
        interviewOverallCount += 1;

        const sess = sessionMap.get(ev.sessionId);
        const stored = sess?.config as unknown as InterviewSessionConfigStored | null;
        for (const pq of parsed.data.perQuestion) {
          const q = stored?.plan.questions.find((item) => item.id === pq.questionId);
          const topic = q?.topic || 'General AI';
          const prev = topicTotals.get(topic) ?? { sum: 0, count: 0 };
          prev.sum += pq.technicalScore;
          prev.count += 1;
          topicTotals.set(topic, prev);
        }
      }
    } else if (ev.kind === 'chill-summary') {
      const parsed = ChillSummarySchema.safeParse(ev.data);
      if (parsed.success) {
        for (const m of parsed.data.mistakes) {
          const normKey = `${m.type}:${m.why
            .toLowerCase()
            .replace(/[^a-z0-9\u00C0-\u024F\u1E00-\u1EFF]+/gi, ' ')
            .trim()
            .slice(0, 40)}`;
          const prev = mistakeBuckets.get(normKey);
          if (prev) {
            prev.count += 1;
          } else {
            mistakeBuckets.set(normKey, {
              type: m.type,
              example: m.said,
              better: m.better,
              why: m.why,
              count: 1
            });
          }
        }
      }
    }
  }

  const interviewByTopic = Array.from(topicTotals.entries())
    .map(([topic, stats]) => ({
      topic,
      avgTechnical: Number((stats.sum / stats.count).toFixed(1)),
      count: stats.count
    }))
    .toSorted((a, b) => b.count - a.count)
    .slice(0, 8);

  const topMistakes = Array.from(mistakeBuckets.values())
    .toSorted((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    kpis: {
      speakingMinutesThisWeek: Number((weekSpeakingSec / 60).toFixed(1)),
      streakDays: computeStreak(activeDates),
      latestIeltsBand,
      avgInterviewScore:
        interviewOverallCount > 0
          ? Number((interviewOverallSum / interviewOverallCount).toFixed(1))
          : null,
      monthCostUsd,
      totalSessions: allSessions.length
    },
    dailySpeaking14d,
    ieltsTrend,
    interviewByTopic,
    topMistakes
  };
}
