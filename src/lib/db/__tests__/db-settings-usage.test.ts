import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createMigratedDb, schema } from '../client';
import { getVietnamDateKey } from '@/lib/usage';
import { AppSettingsPatchSchema, DEFAULT_APP_SETTINGS } from '@/features/settings/api/types';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
      } catch {
        // Windows may hold libsql file handle briefly after close in temp dir.
      }
    }
  }
});

describe('SQLite + Drizzle migrations', () => {
  it('auto-creates directory, runs migrations and persists rows across tables', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alo-db-test-'));
    tempDirs.push(tmpDir);
    const dbFile = path.join(tmpDir, 'nested', 'alo-test.db');
    const url = `file:${dbFile.replace(/\\/g, '/')}`;

    const { db, client } = await createMigratedDb(url);
    try {
      expect(fs.existsSync(dbFile)).toBe(true);

      await db.insert(schema.settings).values({ key: 'tts.voice', value: 'nova' });
      const rows = await db.select().from(schema.settings);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toEqual({ key: 'tts.voice', value: 'nova' });

      const now = new Date();
      await db.insert(schema.sessions).values({
        id: 'sess-1',
        room: 'chill',
        title: 'Coffee break',
        status: 'active',
        startedAt: now
      });
      await db.insert(schema.turns).values({
        id: 'turn-1',
        sessionId: 'sess-1',
        idx: 0,
        role: 'user',
        text: 'Hello there',
        createdAt: now
      });

      const savedTurns = await db.select().from(schema.turns);
      expect(savedTurns).toHaveLength(1);
      expect(savedTurns[0]?.text).toBe('Hello there');
    } finally {
      client.close();
    }
  });
});

describe('Settings schema & Vietnam date key', () => {
  it('validates partial setting patches and rejects out-of-range values', () => {
    const ok = AppSettingsPatchSchema.safeParse({
      'tts.voice': 'alloy',
      'tts.speed': 0.9,
      'vad.redemptionMs.interview': 1500
    });
    expect(ok.success).toBe(true);

    const bad = AppSettingsPatchSchema.safeParse({ 'tts.speed': 5 });
    expect(bad.success).toBe(false);
    expect(DEFAULT_APP_SETTINGS['feedback.language']).toBe('vi');
  });

  it('computes YYYY-MM-DD in Asia/Ho_Chi_Minh timezone', () => {
    // 2026-12-18 18:30 UTC is 2026-12-19 01:30 in UTC+7
    const utcLate = new Date('2026-12-18T18:30:00Z');
    expect(getVietnamDateKey(utcLate)).toBe('2026-12-19');
  });
});
