import {
  aiErrorResponse,
  getAiConfig,
  getOpenRouterHeaders,
  mapOpenRouterError,
  OPENROUTER_BASE_URL
} from '@/lib/ai';

export const runtime = 'nodejs';

interface OpenRouterKeyPayload {
  data?: {
    label?: string;
    limit?: number | null;
    limit_remaining?: number | null;
    usage?: number;
    is_free_tier?: boolean;
  };
}

export async function GET() {
  const startedAt = Date.now();
  try {
    const config = await getAiConfig();
    const res = await fetch(`${OPENROUTER_BASE_URL}/key`, {
      headers: getOpenRouterHeaders(config.apiKey),
      signal: AbortSignal.timeout(15_000)
    });

    if (!res.ok) {
      throw mapOpenRouterError(res.status, await res.text());
    }

    const payload = (await res.json()) as OpenRouterKeyPayload;
    return Response.json({
      ok: true,
      ms: Date.now() - startedAt,
      key: {
        limit: payload.data?.limit ?? null,
        limitRemaining: payload.data?.limit_remaining ?? null,
        usage: payload.data?.usage ?? 0,
        isFreeTier: payload.data?.is_free_tier ?? false
      },
      models: {
        chat: config.chatModel,
        eval: config.evalModel,
        stt: config.sttModel,
        tts: config.ttsModel,
        ttsVoice: config.ttsVoice,
        pronunciation: config.pronunciationModel,
        pronunciationProvider: config.pronunciationProvider
      },
      azureSpeechConfigured: Boolean(config.azureSpeechKey && config.azureSpeechRegion)
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
