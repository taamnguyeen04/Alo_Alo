import { integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export interface TurnMetrics {
  speechMs: number;
  wordCount: number;
  wpm: number;
  longPauses: number;
  sttMs?: number;
  llmMs?: number;
  ttsMs?: number;
}

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  room: text('room', { enum: ['chill', 'interview', 'ielts'] }).notNull(),
  title: text('title'),
  config: text('config', { mode: 'json' }).$type<Record<string, unknown>>(),
  status: text('status', { enum: ['active', 'completed', 'abandoned'] })
    .notNull()
    .default('active'),
  startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
  endedAt: integer('ended_at', { mode: 'timestamp_ms' }),
  speakingMs: integer('speaking_ms').notNull().default(0),
  costUsd: real('cost_usd').notNull().default(0)
});

export const turns = sqliteTable('turns', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .notNull()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  idx: integer('idx').notNull(),
  role: text('role', { enum: ['user', 'assistant', 'system'] }).notNull(),
  text: text('text').notNull(),
  part: text('part'),
  audioPath: text('audio_path'),
  metrics: text('metrics', { mode: 'json' }).$type<TurnMetrics>(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
});

export const evaluations = sqliteTable('evaluations', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .notNull()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  kind: text('kind', {
    enum: ['chill-summary', 'interview-report', 'ielts-report', 'pronunciation']
  }).notNull(),
  overall: real('overall'),
  data: text('data', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
  model: text('model'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
});

export const vocab = sqliteTable('vocab', {
  id: text('id').primaryKey(),
  term: text('term').notNull(),
  meaning: text('meaning').notNull(),
  example: text('example'),
  sourceSessionId: text('source_session_id'),
  reviewCount: integer('review_count').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
});

export const presets = sqliteTable('presets', {
  id: text('id').primaryKey(),
  room: text('room', { enum: ['interview', 'ielts', 'chill'] }).notNull(),
  name: text('name').notNull(),
  config: text('config', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).$type<unknown>().notNull()
});

export const usageDaily = sqliteTable(
  'usage_daily',
  {
    date: text('date').notNull(),
    room: text('room').notNull(),
    speakingSeconds: integer('speaking_seconds').notNull().default(0),
    costUsd: real('cost_usd').notNull().default(0)
  },
  (t) => [primaryKey({ columns: [t.date, t.room] })]
);

export type SessionRow = typeof sessions.$inferSelect;
export type TurnRow = typeof turns.$inferSelect;
export type EvaluationRow = typeof evaluations.$inferSelect;
export type VocabRow = typeof vocab.$inferSelect;
export type PresetRow = typeof presets.$inferSelect;
export type SettingRow = typeof settings.$inferSelect;
export type UsageDailyRow = typeof usageDaily.$inferSelect;
