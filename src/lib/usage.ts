import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db/client';
import { getSettings } from '@/features/settings/api/data';

/** Formats a Date as YYYY-MM-DD in Asia/Ho_Chi_Minh (UTC+7). */
export function getVietnamDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export async function addDailyUsage(params: {
  room: string;
  speakingSeconds?: number;
  costUsd?: number;
  date?: string;
}): Promise<void> {
  const date = params.date ?? getVietnamDateKey();
  const speakingSeconds = Math.max(0, Math.round(params.speakingSeconds ?? 0));
  const costUsd = Math.max(0, Number.isFinite(params.costUsd ?? 0) ? (params.costUsd ?? 0) : 0);

  if (speakingSeconds === 0 && costUsd === 0) return;

  const db = await getDb();
  await db
    .insert(schema.usageDaily)
    .values({
      date,
      room: params.room,
      speakingSeconds,
      costUsd
    })
    .onConflictDoUpdate({
      target: [schema.usageDaily.date, schema.usageDaily.room],
      set: {
        speakingSeconds: sql`${schema.usageDaily.speakingSeconds} + ${speakingSeconds}`,
        costUsd: sql`${schema.usageDaily.costUsd} + ${costUsd}`
      }
    });
}

export interface TodayUsageSummary {
  date: string;
  speakingSeconds: number;
  speakingMinutes: number;
  dailyLimitMinutes: number;
  remainingMinutes: number;
  limitReached: boolean;
  costUsd: number;
  byRoom: Record<string, { speakingSeconds: number; costUsd: number }>;
}

export async function getTodayUsage(
  date: string = getVietnamDateKey()
): Promise<TodayUsageSummary> {
  const [db, currentSettings] = await Promise.all([getDb(), getSettings()]);
  const rows = await db.select().from(schema.usageDaily).where(eq(schema.usageDaily.date, date));

  let speakingSeconds = 0;
  let costUsd = 0;
  const byRoom: Record<string, { speakingSeconds: number; costUsd: number }> = {};

  for (const row of rows) {
    speakingSeconds += row.speakingSeconds;
    costUsd += row.costUsd;
    byRoom[row.room] = {
      speakingSeconds: row.speakingSeconds,
      costUsd: row.costUsd
    };
  }

  const dailyLimitMinutes = currentSettings['limits.dailyMinutes'];
  const speakingMinutes = speakingSeconds / 60;
  const remainingMinutes = Math.max(0, dailyLimitMinutes - speakingMinutes);

  return {
    date,
    speakingSeconds,
    speakingMinutes,
    dailyLimitMinutes,
    remainingMinutes,
    limitReached: speakingMinutes >= dailyLimitMinutes,
    costUsd,
    byRoom
  };
}
