import { z } from 'zod';
import { aiErrorResponse, AiError, MAX_TTS_CHARS, synthesize } from '@/lib/ai';

export const runtime = 'nodejs';

const TtsRequestSchema = z.object({
  text: z.string().trim().min(1, 'Văn bản không được để trống').max(MAX_TTS_CHARS),
  voice: z.string().trim().min(1).optional(),
  model: z.string().trim().min(1).optional(),
  speed: z.number().min(0.5).max(2.0).optional(),
  instructions: z.string().trim().max(300).optional()
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = TtsRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, parsed.error.issues.map((i) => i.message).join('; '));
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
