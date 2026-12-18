import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { aiErrorResponse, AiError, getAiConfig, MAX_TTS_CHARS, synthesize } from '@/lib/ai';

export const runtime = 'nodejs';

const TtsRequestSchema = z.object({
  text: z.string().trim().min(1, 'Văn bản không được để trống').max(MAX_TTS_CHARS),
  voice: z.string().trim().min(1).optional(),
  model: z.string().trim().min(1).optional(),
  speed: z.number().min(0.5).max(2.0).optional(),
  instructions: z.string().trim().max(300).optional(),
  cacheKey: z.string().trim().max(120).optional()
});

const TTS_CACHE_DIR = path.join(process.cwd(), 'data', 'tts-cache');

function computeCacheFilePath(parts: string[]): string {
  const hash = crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 32);
  return path.join(TTS_CACHE_DIR, `${hash}.mp3`);
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = TtsRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, parsed.error.issues.map((i) => i.message).join('; '));
    }

    const config = await getAiConfig();
    const effectiveModel = parsed.data.model || config.ttsModel;
    const effectiveVoice = parsed.data.voice || config.ttsVoice;
    const effectiveSpeed = parsed.data.speed ?? config.ttsSpeed;

    if (parsed.data.cacheKey) {
      const cacheFile = computeCacheFilePath([
        effectiveModel,
        effectiveVoice,
        String(effectiveSpeed),
        parsed.data.text
      ]);
      if (fs.existsSync(cacheFile)) {
        const bytes = fs.readFileSync(cacheFile);
        return new Response(bytes, {
          status: 200,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Cache-Control': 'private, max-age=86400',
            'X-Alo-Tts-Cache': 'HIT',
            'X-Alo-Tts-Model': effectiveModel
          }
        });
      }

      const result = await synthesize(parsed.data.text, {
        voice: effectiveVoice,
        model: effectiveModel,
        speed: effectiveSpeed,
        instructions: parsed.data.instructions
      });

      const arrayBuf = await result.response.arrayBuffer();
      try {
        fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });
        fs.writeFileSync(cacheFile, Buffer.from(arrayBuf));
      } catch {
        // Ignore non-fatal cache write failure.
      }

      return new Response(arrayBuf, {
        status: 200,
        headers: {
          'Content-Type': result.contentType,
          'Cache-Control': 'private, max-age=86400',
          'X-Alo-Tts-Cache': 'MISS',
          'X-Alo-Tts-Model': result.model
        }
      });
    }

    const result = await synthesize(parsed.data.text, {
      voice: parsed.data.voice,
      model: parsed.data.model,
      speed: parsed.data.speed,
      instructions: parsed.data.instructions
    });

    return new Response(result.response.body, {
      status: 200,
      headers: {
        'Content-Type': result.contentType,
        'Cache-Control': 'no-store',
        'X-Alo-Tts-Model': result.model
      }
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
