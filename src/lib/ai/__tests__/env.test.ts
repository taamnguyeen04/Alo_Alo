import { describe, expect, it } from 'vitest';
import { parseEnv } from '../env';
import { AiError } from '../errors';

describe('parseEnv', () => {
  it('throws MISSING_API_KEY error when OPENROUTER_API_KEY is missing', () => {
    expect(() =>
      parseEnv({
        OPENROUTER_CHAT_MODEL: 'nvidia/nemotron-3.5-super-vl:free'
      })
    ).toThrow(AiError);

    try {
      parseEnv({ OPENROUTER_CHAT_MODEL: 'nvidia/nemotron-3.5-super-vl:free' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect((err as AiError).code).toBe('MISSING_API_KEY');
      expect((err as AiError).status).toBe(503);
    }
  });

  it('parses valid env with defaults and boolean transform', () => {
    const parsed = parseEnv({
      OPENROUTER_API_KEY: 'sk-or-v1-test-key-123456',
      OPENROUTER_CHAT_MODEL: 'nvidia/nemotron-3.5-super-vl:free',
      APP_DAILY_LIMIT_MINUTES: '45',
      APP_KEEP_RECORDINGS: 'true'
    });

    expect(parsed.OPENROUTER_CHAT_MODEL).toBe('nvidia/nemotron-3.5-super-vl:free');
    expect(parsed.APP_DAILY_LIMIT_MINUTES).toBe(45);
    expect(parsed.APP_KEEP_RECORDINGS).toBe(true);
    expect(parsed.DATABASE_URL).toBe('file:./data/alo.db');
  });
});
