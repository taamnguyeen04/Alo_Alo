import 'server-only';
import { and, desc, gte, inArray, lte } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db/client';
import type { HistoryFilters, HistoryResponse } from './types';

type RoomEnum = 'chill' | 'interview' | 'ielts';

export async function getHistorySessions(filters: HistoryFilters = {}): Promise<HistoryResponse> {
  const db = await getDb();
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters.limit ?? 10));

  const conditions = [];
  if (filters.rooms) {
    const validRooms = filters.rooms
      .split(',')
      .map((s) => s.trim())
      .filter((s): s is RoomEnum => s === 'chill' || s === 'interview' || s === 'ielts');
    if (validRooms.length > 0) {
      conditions.push(inArray(schema.sessions.room, validRooms));
    }
  }
  if (filters.from) {
    const d = new Date(filters.from);
    if (!Number.isNaN(d.getTime())) conditions.push(gte(schema.sessions.startedAt, d));
  }
  if (filters.to) {
    const d = new Date(filters.to);
    if (!Number.isNaN(d.getTime())) conditions.push(lte(schema.sessions.startedAt, d));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const rows = await db
    .select()
    .from(schema.sessions)
    .where(whereClause)
    .orderBy(desc(schema.sessions.startedAt));

  const evalRows = await db
    .select({
      sessionId: schema.evaluations.sessionId,
      overall: schema.evaluations.overall,
      kind: schema.evaluations.kind
    })
    .from(schema.evaluations);

  const evalMap = new Map(evalRows.map((e) => [e.sessionId, e]));

  let items = rows.map((row) => ({
    id: row.id,
    room: row.room,
    title: row.title,
    status: row.status,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    speakingMs: row.speakingMs,
    costUsd: row.costUsd,
    evaluationOverall: evalMap.get(row.id)?.overall ?? null,
    evaluationKind: evalMap.get(row.id)?.kind ?? null
  }));

  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    items = items.filter(
      (item) => (item.title ?? '').toLowerCase().includes(q) || item.room.includes(q)
    );
  }

  if (filters.sort) {
    try {
      const sortArr = JSON.parse(filters.sort) as Array<{ id: string; desc: boolean }>;
      const first = sortArr[0];
      if (first) {
        const dir = first.desc ? -1 : 1;
        items = items.toSorted((a, b) => {
          if (first.id === 'speakingMs') return (a.speakingMs - b.speakingMs) * dir;
          if (first.id === 'costUsd') return (a.costUsd - b.costUsd) * dir;
          if (first.id === 'evaluationOverall') {
            return ((a.evaluationOverall ?? -1) - (b.evaluationOverall ?? -1)) * dir;
          }
          if (first.id === 'title') return (a.title ?? '').localeCompare(b.title ?? '') * dir;
          return (new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()) * dir;
        });
      }
    } catch {
      // Ignore malformed sort parameter.
    }
  }

  const total = items.length;
  const offset = (page - 1) * limit;
  return {
    items: items.slice(offset, offset + limit),
    total_items: total,
    page,
    limit
  };
}
