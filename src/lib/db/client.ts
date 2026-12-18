import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import * as schema from './schema';

export type AppDb = LibSQLDatabase<typeof schema>;

const MIGRATIONS_FOLDER = path.resolve(process.cwd(), 'src/lib/db/migrations');

function ensureFileDirectory(url: string): void {
  if (!url.startsWith('file:')) return;
  const rawPath = url.slice('file:'.length);
  if (!rawPath || rawPath === ':memory:') return;
  const absolute = path.isAbsolute(rawPath)
    ? rawPath
    : path.resolve(/* turbopackIgnore: true */ process.cwd(), rawPath);
  const dir = path.dirname(absolute);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export async function createMigratedDb(url: string): Promise<{ db: AppDb; client: Client }> {
  ensureFileDirectory(url);
  const client = createClient({ url });
  await client.execute('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { db, client };
}

const globalForDb = globalThis as typeof globalThis & {
  aloDbPromise?: Promise<AppDb>;
  aloDbUrl?: string;
};

export function getDatabaseUrl(): string {
  return process.env.DATABASE_URL?.trim() || 'file:./data/alo.db';
}

/** Returns the singleton Drizzle DB instance, creating data/ and running migrations once. */
export async function getDb(): Promise<AppDb> {
  const url = getDatabaseUrl();
  if (!globalForDb.aloDbPromise || globalForDb.aloDbUrl !== url) {
    globalForDb.aloDbUrl = url;
    globalForDb.aloDbPromise = createMigratedDb(url)
      .then((res) => res.db)
      .catch((err) => {
        globalForDb.aloDbPromise = undefined;
        throw err;
      });
  }
  return globalForDb.aloDbPromise;
}

export { schema };
