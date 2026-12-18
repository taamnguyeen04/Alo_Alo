import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import type { ProfilePayload } from './types';

const CONTENT_DIR = path.resolve(process.cwd(), 'content');
const PROFILE_PATH = path.join(CONTENT_DIR, 'profile.md');
const EXAMPLE_PATH = path.join(CONTENT_DIR, 'profile.example.md');

let cachedProfile: { mtimeMs: number; content: string } | null = null;

function ensureProfileFile(): void {
  if (fs.existsSync(PROFILE_PATH)) return;
  if (!fs.existsSync(CONTENT_DIR)) {
    fs.mkdirSync(CONTENT_DIR, { recursive: true });
  }
  if (fs.existsSync(EXAMPLE_PATH)) {
    fs.copyFileSync(EXAMPLE_PATH, PROFILE_PATH);
  } else {
    fs.writeFileSync(PROFILE_PATH, '# Learner profile\n\n- Native language: Vietnamese\n', 'utf8');
  }
}

/** Reads content/profile.md with mtime-based cache, creating it from profile.example.md if needed. */
export function getProfileMarkdown(): string {
  ensureProfileFile();
  const stat = fs.statSync(PROFILE_PATH);
  if (cachedProfile && cachedProfile.mtimeMs === stat.mtimeMs) {
    return cachedProfile.content;
  }
  const content = fs.readFileSync(PROFILE_PATH, 'utf8');
  cachedProfile = { mtimeMs: stat.mtimeMs, content };
  return content;
}

export function getProfilePayload(): ProfilePayload {
  const content = getProfileMarkdown();
  const stat = fs.statSync(PROFILE_PATH);
  return {
    content,
    updatedAt: stat.mtime.toISOString()
  };
}

export function saveProfileMarkdown(content: string): ProfilePayload {
  if (!fs.existsSync(CONTENT_DIR)) {
    fs.mkdirSync(CONTENT_DIR, { recursive: true });
  }
  fs.writeFileSync(PROFILE_PATH, content, 'utf8');
  const stat = fs.statSync(PROFILE_PATH);
  cachedProfile = { mtimeMs: stat.mtimeMs, content };
  return {
    content,
    updatedAt: stat.mtime.toISOString()
  };
}

export function resetProfileMarkdown(): ProfilePayload {
  const template = fs.existsSync(EXAMPLE_PATH)
    ? fs.readFileSync(EXAMPLE_PATH, 'utf8')
    : '# Learner profile\n';
  return saveProfileMarkdown(template);
}
