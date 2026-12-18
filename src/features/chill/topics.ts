import rawTopics from '../../../content/chill/topics.json';
import type { ChillTopic } from './schemas';

export const CHILL_TOPICS: ChillTopic[] = rawTopics as ChillTopic[];

export function pickRandomTopic(excludeId?: string): ChillTopic {
  const pool = CHILL_TOPICS.filter((t) => t.id !== excludeId);
  const source = pool.length > 0 ? pool : CHILL_TOPICS;
  const idx = Math.floor(Math.random() * source.length);
  return source[idx] ?? CHILL_TOPICS[0]!;
}
