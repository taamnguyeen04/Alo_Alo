import 'server-only';
import { getAiConfig } from './env';
import { AiError, mapOpenRouterError } from './errors';
import { getOpenRouterHeaders, OPENROUTER_BASE_URL } from './openrouter';

export const MAX_TTS_CHARS = 1000;

export interface SynthesizeOptions {
  model?: string;
  voice?: string;
  speed?: number;
  instructions?: string;
  fetchImpl?: typeof fetch;
}

export interface SynthesizeResult {
  response: Response;
  contentType: string;
  model: string;
  voice?: string;
}

export async function synthesize(
  text: string,
  opts: SynthesizeOptions = {}
): Promise<SynthesizeResult> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new AiError('BAD_REQUEST', 400, 'Nội dung TTS không được để trống.');
  }
  if (trimmed.length > MAX_TTS_CHARS) {
    throw new AiError(
      'BAD_REQUEST',
      400,
      `Văn bản TTS vượt quá giới hạn ${MAX_TTS_CHARS} ký tự mỗi lượt.`
    );
  }

  const config = await getAiConfig();
  const model = opts.model || config.ttsModel;
  const voice = opts.voice || config.ttsVoice;
  const speed = opts.speed ?? config.ttsSpeed;
  const instructions = opts.instructions;
  const fetcher = opts.fetchImpl ?? fetch;

  const callTts = async (payload: Record<string, unknown>) =>
    fetcher(`${OPENROUTER_BASE_URL}/audio/speech`, {
      method: 'POST',
      headers: {
        ...getOpenRouterHeaders(config.apiKey),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(45_000)
    });

  const fullPayload: Record<string, unknown> = {
    model,
    input: trimmed,
    voice,
    response_format: 'mp3',
    ...(typeof speed === 'number' && speed !== 1 ? { speed } : {}),
    ...(instructions ? { instructions } : {})
  };

  let res = await callTts(fullPayload);

  // Brief backoff retry on transient 429 or 5xx upstream errors.
  if (!res.ok && (res.status === 429 || res.status >= 500)) {
    await new Promise((r) => setTimeout(r, 900));
    res = await callTts(fullPayload);
  }

  // Retry without optional speed/instructions if provider returns 400.
  if (
    !res.ok &&
    res.status === 400 &&
    (fullPayload.speed !== undefined || fullPayload.instructions)
  ) {
    res = await callTts({
      model,
      input: trimmed,
      voice,
      response_format: 'mp3'
    });
  }

  // Retry without voice if a provider rejects the configured voice name.
  let usedVoice: string | undefined = voice;
  if (!res.ok && res.status === 400 && voice) {
    usedVoice = undefined;
    res = await callTts({
      model,
      input: trimmed,
      response_format: 'mp3'
    });
  }

  if (!res.ok) {
    throw mapOpenRouterError(res.status, await res.text());
  }

  return {
    response: res,
    contentType: res.headers.get('content-type') || 'audio/mpeg',
    model,
    voice: usedVoice
  };
}
