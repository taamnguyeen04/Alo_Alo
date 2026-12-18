import 'server-only';
import { getAiConfig } from './env';
import { mapOpenRouterError } from './errors';
import { getOpenRouterHeaders, OPENROUTER_BASE_URL } from './openrouter';

export interface TranscriptWord {
  word: string;
  start: number;
  end: number;
}

export interface TranscriptSegment {
  id?: number;
  start: number;
  end: number;
  text: string;
}

export interface TranscribeOptions {
  model?: string;
  format?: 'wav' | 'mp3' | 'webm' | 'ogg' | 'm4a' | 'flac';
  language?: string;
  withTimestamps?: boolean;
  fetchImpl?: typeof fetch;
}

export interface TranscribeResult {
  text: string;
  words?: TranscriptWord[];
  segments?: TranscriptSegment[];
  durationSec?: number;
  costUsd?: number;
  model: string;
}

interface RawTranscriptionResponse {
  text?: string;
  duration?: number;
  words?: TranscriptWord[];
  segments?: TranscriptSegment[];
  usage?: {
    seconds?: number;
    cost?: number;
  };
}

/** Strips provider diarization tags such as `<|speaker:0|>` from transcribed text. */
export function cleanTranscriptText(raw: string): string {
  return raw
    .replace(/<\|speaker:\d+\|>\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function transcribe(
  audio: ArrayBuffer | Buffer,
  opts: TranscribeOptions = {}
): Promise<TranscribeResult> {
  const config = await getAiConfig();
  const model = opts.model || config.sttModel;
  const format = opts.format ?? 'wav';
  const language = opts.language ?? 'en';
  const withTimestamps = opts.withTimestamps ?? false;
  const fetcher = opts.fetchImpl ?? fetch;

  const base64 = Buffer.isBuffer(audio)
    ? audio.toString('base64')
    : Buffer.from(audio).toString('base64');

  const callEndpoint = async (includeVerbose: boolean) => {
    const body: Record<string, unknown> = {
      model,
      input_audio: { data: base64, format },
      language,
      temperature: 0
    };
    if (includeVerbose) {
      body.response_format = 'verbose_json';
      body.timestamp_granularities = ['word', 'segment'];
    }

    return fetcher(`${OPENROUTER_BASE_URL}/audio/transcriptions`, {
      method: 'POST',
      headers: {
        ...getOpenRouterHeaders(config.apiKey),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000)
    });
  };

  let res = await callEndpoint(withTimestamps);

  // Brief backoff retry on transient 429 or 5xx upstream errors.
  if (!res.ok && (res.status === 429 || res.status >= 500)) {
    await new Promise((r) => setTimeout(r, 900));
    res = await callEndpoint(withTimestamps);
  }

  // Some STT models reject verbose_json / timestamp_granularities; retry with plain json.
  if (!res.ok && res.status === 400 && withTimestamps) {
    res = await callEndpoint(false);
  }

  if (!res.ok) {
    throw mapOpenRouterError(res.status, await res.text());
  }

  const data = (await res.json()) as RawTranscriptionResponse;
  const text = cleanTranscriptText(data.text ?? '');
  const segments = data.segments?.map((seg) => ({
    ...seg,
    text: cleanTranscriptText(seg.text)
  }));

  return {
    text,
    words: data.words,
    segments,
    durationSec: data.duration ?? data.usage?.seconds,
    costUsd: data.usage?.cost,
    model
  };
}
