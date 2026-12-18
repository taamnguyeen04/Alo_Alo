import 'server-only';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { getEnv } from './env';

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

export const OPENROUTER_APP_HEADERS = {
  'HTTP-Referer': 'http://localhost:3000',
  'X-Title': 'Alo_Alo'
} as const;

export function getOpenRouterHeaders(apiKey?: string): Record<string, string> {
  const key = apiKey ?? getEnv().OPENROUTER_API_KEY;
  return {
    Authorization: `Bearer ${key}`,
    ...OPENROUTER_APP_HEADERS
  };
}

export function getOpenRouterClient(apiKey?: string) {
  const key = apiKey ?? getEnv().OPENROUTER_API_KEY;
  return createOpenRouter({
    apiKey: key,
    headers: { ...OPENROUTER_APP_HEADERS }
  });
}
