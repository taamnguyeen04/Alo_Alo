import 'server-only';
import { desc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db/client';
import rawExaminer from '../../../content/ielts/examiner.json';
import rawPart1 from '../../../content/ielts/part1.json';
import rawPart23 from '../../../content/ielts/part23.json';
import type {
  IeltsExaminerLines,
  IeltsPart1Topic,
  IeltsPart23Entry,
  IeltsSessionConfigStored,
  IeltsTestMode,
  IeltsTestScript
} from './schemas';
import { buildIeltsTestScript } from './test-script';

export const IELTS_PART1_BANK = rawPart1 as IeltsPart1Topic[];
export const IELTS_PART23_BANK = rawPart23 as IeltsPart23Entry[];
export const IELTS_EXAMINER_LINES = rawExaminer as IeltsExaminerLines;

export async function generateFreshIeltsScript(mode: IeltsTestMode): Promise<IeltsTestScript> {
  const db = await getDb();
  const recentSessions = await db
    .select({ config: schema.sessions.config })
    .from(schema.sessions)
    .where(eq(schema.sessions.room, 'ielts'))
    .orderBy(desc(schema.sessions.startedAt))
    .limit(10);

  const recentCueCardIds: string[] = [];
  const recentPart1Ids: string[] = [];

  for (const row of recentSessions) {
    const cfg = row.config as unknown as IeltsSessionConfigStored | null;
    if (cfg?.script?.part23?.id) {
      recentCueCardIds.push(cfg.script.part23.id);
    }
    for (const t of cfg?.script?.part1Topics ?? []) {
      if (!t.core && t.id) recentPart1Ids.push(t.id);
    }
  }

  return buildIeltsTestScript({
    mode,
    examiner: IELTS_EXAMINER_LINES,
    part1Bank: IELTS_PART1_BANK,
    part23Bank: IELTS_PART23_BANK,
    recentCueCardIds,
    recentPart1Ids
  });
}
