export type AnkiCardFilter = 'new_and_due' | 'new' | 'due' | 'leech';

export interface ParsedAnkiFace {
  text: string;
  sounds: string[];
}

/** Escapes double quotes and backslashes for Anki search queries. */
export function escapeAnkiQueryValue(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
}

/** Builds an AnkiConnect `findCards` search query from deck name and card filter. */
export function buildAnkiSearchQuery(deck: string, filter: AnkiCardFilter): string {
  const parts: string[] = ['-is:suspended', '-is:buried'];
  const cleanDeck = deck.trim();
  if (cleanDeck) {
    parts.push(`deck:"${escapeAnkiQueryValue(cleanDeck)}"`);
  }

  switch (filter) {
    case 'new':
      parts.push('is:new');
      break;
    case 'due':
      parts.push('is:due');
      break;
    case 'leech':
      parts.push('(tag:leech OR prop:lapses>=3)');
      break;
    case 'new_and_due':
    default:
      parts.push('(is:new OR is:due)');
      break;
  }

  return parts.join(' ');
}

/** Extracts `[sound:filename.mp3]` references and strips HTML/style tags into readable plain text. */
export function parseAnkiCardHtml(html: string): ParsedAnkiFace {
  const sounds: string[] = [];
  const withoutSounds = html.replace(/\[sound:([^\]]+)\]/gi, (_match, file: string) => {
    const clean = file.trim();
    if (clean && !sounds.includes(clean)) {
      sounds.push(clean);
    }
    return '';
  });

  const text = withoutSounds
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<hr[^>]*>/gi, '\n---\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { text, sounds };
}

/** Checks if a given local hour (0–23) falls inside [startHour, endHour] (supports overnight wrap). */
export function isWithinActiveHours(hour: number, startHour: number, endHour: number): boolean {
  if (startHour === endHour) return true;
  if (startHour < endHour) {
    return hour >= startHour && hour <= endHour;
  }
  return hour >= startHour || hour <= endHour;
}

export interface SprintScheduleCheck {
  enabled: boolean;
  intervalMinutes: number;
  lastCompletedAtMs: number;
  snoozedUntilMs: number;
  nowMs: number;
  activeHoursStart: number;
  activeHoursEnd: number;
  currentHour: number;
  isBusyOrInSession: boolean;
}

/** Pure scheduler gate deciding whether an automatic Anki study sprint should fire right now. */
export function shouldTriggerAnkiSprint(input: SprintScheduleCheck): boolean {
  if (!input.enabled) return false;
  if (input.isBusyOrInSession) return false;
  if (!isWithinActiveHours(input.currentHour, input.activeHoursStart, input.activeHoursEnd)) {
    return false;
  }
  if (input.snoozedUntilMs > input.nowMs) return false;
  const elapsedMs = input.nowMs - input.lastCompletedAtMs;
  return elapsedMs >= input.intervalMinutes * 60_000;
}
