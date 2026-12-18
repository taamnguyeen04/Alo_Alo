import 'server-only';
import { mapOpenRouterError } from './errors';
import { getOpenRouterHeaders, OPENROUTER_BASE_URL } from './openrouter';

export type ModelKind = 'chat' | 'stt' | 'tts' | 'audio';

export interface NormalizedModel {
  id: string;
  name: string;
  pricing: {
    prompt: number;
    completion: number;
  };
  contextLength?: number;
  voices?: string[];
  isFree: boolean;
}

interface RawOpenRouterModel {
  id: string;
  name?: string;
  context_length?: number;
  pricing?: {
    prompt?: string | number;
    completion?: string | number;
  };
  supported_voices?: string[] | null;
  architecture?: {
    input_modalities?: string[];
    output_modalities?: string[];
    supported_voices?: string[] | null;
  };
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map<ModelKind, { expiresAt: number; models: NormalizedModel[] }>();

export function clearModelsCache(): void {
  cache.clear();
}

function toNumber(v: string | number | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function normalizeModelList(raw: RawOpenRouterModel[], kind: ModelKind): NormalizedModel[] {
  return raw
    .filter((m) => {
      if (!m?.id) return false;
      if (kind === 'chat') {
        const inputs = m.architecture?.input_modalities ?? ['text'];
        const outputs = m.architecture?.output_modalities ?? ['text'];
        return inputs.includes('text') && outputs.includes('text');
      }
      if (kind === 'audio') {
        const inputs = m.architecture?.input_modalities ?? [];
        const outputs = m.architecture?.output_modalities ?? [];
        return inputs.includes('audio') && outputs.includes('text');
      }
      return true;
    })
    .map((m) => {
      const prompt = toNumber(m.pricing?.prompt);
      const completion = toNumber(m.pricing?.completion);
      const voicesRaw = m.supported_voices ?? m.architecture?.supported_voices;
      const voices = Array.isArray(voicesRaw) && voicesRaw.length > 0 ? voicesRaw : undefined;
      return {
        id: m.id,
        name: m.name || m.id,
        pricing: { prompt, completion },
        contextLength: typeof m.context_length === 'number' ? m.context_length : undefined,
        voices,
        isFree: (prompt === 0 && completion === 0) || m.id.endsWith(':free')
      };
    })
    .toSorted((a, b) => {
      if (a.isFree !== b.isFree) return a.isFree ? -1 : 1;
      return a.pricing.prompt - b.pricing.prompt;
    });
}

export async function listModels(
  kind: ModelKind,
  opts?: { forceRefresh?: boolean; fetchImpl?: typeof fetch }
): Promise<NormalizedModel[]> {
  const now = Date.now();
  const cached = cache.get(kind);
  if (!opts?.forceRefresh && cached && cached.expiresAt > now) {
    return cached.models;
  }

  const query =
    kind === 'stt'
      ? '?output_modalities=transcription'
      : kind === 'tts'
        ? '?output_modalities=speech'
        : '';

  const fetcher = opts?.fetchImpl ?? fetch;
  let headers: Record<string, string> = {};
  try {
    headers = getOpenRouterHeaders();
  } catch {
    // OpenRouter /models is publicly readable even before API key is configured.
  }

  const res = await fetcher(`${OPENROUTER_BASE_URL}/models${query}`, {
    headers,
    signal: AbortSignal.timeout(20_000)
  });

  if (!res.ok) {
    throw mapOpenRouterError(res.status, await res.text());
  }

  const payload = (await res.json()) as { data?: RawOpenRouterModel[] };
  const normalized = normalizeModelList(payload.data ?? [], kind);
  cache.set(kind, { expiresAt: now + CACHE_TTL_MS, models: normalized });
  return normalized;
}
