import 'server-only';
import {
  createTextStreamResponse,
  generateText,
  Output,
  streamText,
  toTextStream,
  type ModelMessage
} from 'ai';
import type { z } from 'zod';
import { getAiConfig } from './env';
import { AiError, toAiError } from './errors';
import { getOpenRouterClient } from './openrouter';

export interface ChatModelOptions {
  model?: string;
  disableReasoning?: boolean;
}

export async function chatModel(opts: ChatModelOptions = {}) {
  const config = await getAiConfig();
  const modelId = opts.model || config.chatModel;
  const client = getOpenRouterClient(config.apiKey);
  const disableReasoning = opts.disableReasoning ?? true;

  return client.chat(modelId, {
    usage: { include: true },
    ...(disableReasoning ? { reasoning: { enabled: false, effort: 'none' } } : {})
  });
}

export async function evalModel(opts: ChatModelOptions = {}) {
  const config = await getAiConfig();
  const modelId = opts.model || config.evalModel;
  const client = getOpenRouterClient(config.apiKey);
  const disableReasoning = opts.disableReasoning ?? true;

  return client.chat(modelId, {
    usage: { include: true },
    ...(disableReasoning ? { reasoning: { enabled: false, effort: 'none' } } : {})
  });
}

export interface StreamChatOptions {
  system: string;
  messages: ModelMessage[];
  model?: string;
  maxOutputTokens?: number;
  temperature?: number;
  disableReasoning?: boolean;
}

export async function streamChat(opts: StreamChatOptions) {
  const model = await chatModel({
    model: opts.model,
    disableReasoning: opts.disableReasoning ?? true
  });

  return streamText({
    model,
    instructions: opts.system,
    messages: opts.messages,
    maxOutputTokens: opts.maxOutputTokens ?? 250,
    temperature: opts.temperature ?? 0.7
  });
}

export function createChatTextStreamResponse(
  result: Awaited<ReturnType<typeof streamChat>>,
  headers?: HeadersInit
): Response {
  return createTextStreamResponse({
    stream: toTextStream({ stream: result.stream }),
    headers: {
      'Cache-Control': 'no-store',
      ...headers
    }
  });
}

export interface GenerateStructuredOptions<T extends z.ZodType> {
  schema: T;
  system: string;
  prompt: string;
  model?: string;
  role?: 'chat' | 'eval';
  maxOutputTokens?: number;
  temperature?: number;
}

export interface GenerateStructuredResult<T> {
  data: T;
  model: string;
  costUsd: number;
}

function extractOpenRouterCost(providerMetadata: unknown): number {
  if (!providerMetadata || typeof providerMetadata !== 'object') return 0;
  const meta = providerMetadata as {
    openrouter?: { usage?: { cost?: number } };
  };
  const cost = meta.openrouter?.usage?.cost;
  return typeof cost === 'number' && Number.isFinite(cost) ? cost : 0;
}

function extractJsonObject(raw: string): string {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

export async function generateStructured<T extends z.ZodType>(
  opts: GenerateStructuredOptions<T>
): Promise<GenerateStructuredResult<z.infer<T>>> {
  const config = await getAiConfig();
  const modelId = opts.model || (opts.role === 'chat' ? config.chatModel : config.evalModel);
  const model =
    opts.role === 'chat'
      ? await chatModel({ model: modelId, disableReasoning: true })
      : await evalModel({ model: modelId, disableReasoning: true });

  // Attempt 1: AI SDK structured output (Output.object).
  try {
    const result = await generateText({
      model,
      output: Output.object({ schema: opts.schema }),
      instructions: opts.system,
      prompt: opts.prompt,
      maxOutputTokens: opts.maxOutputTokens ?? 2500,
      temperature: opts.temperature ?? 0.3
    });

    const parsed = opts.schema.parse(result.output);
    return {
      data: parsed,
      model: modelId,
      costUsd: extractOpenRouterCost(result.finalStep.providerMetadata)
    };
  } catch (firstErr) {
    const mapped = toAiError(firstErr);
    // Do not retry non-retryable auth/credit errors.
    if (mapped.code === 'UNAUTHORIZED' || mapped.code === 'INSUFFICIENT_CREDITS') {
      throw mapped;
    }

    // Attempt 2: Plain JSON generation + strict Zod parse (handles free models without strict json_schema).
    try {
      const jsonSystem = `${opts.system}\n\nIMPORTANT: Return ONLY a single valid raw JSON object matching the requested schema. No markdown fences, no commentary before or after the JSON.`;
      const fallback = await generateText({
        model,
        instructions: jsonSystem,
        prompt: opts.prompt,
        maxOutputTokens: opts.maxOutputTokens ?? 2500,
        temperature: opts.temperature ?? 0.2
      });

      const candidate = extractJsonObject(fallback.text);
      const parsed = opts.schema.parse(JSON.parse(candidate));
      return {
        data: parsed,
        model: modelId,
        costUsd: extractOpenRouterCost(fallback.finalStep.providerMetadata)
      };
    } catch (secondErr) {
      if (secondErr instanceof AiError) throw secondErr;
      const msg =
        secondErr instanceof Error ? secondErr.message : 'Failed to parse structured JSON output';
      throw new AiError('PARSE_ERROR', 502, `Không đọc được JSON có cấu trúc từ LLM: ${msg}`, true);
    }
  }
}
