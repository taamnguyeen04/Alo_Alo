import { z } from 'zod';
import { aiErrorResponse, AiError, listModels } from '@/lib/ai';

export const runtime = 'nodejs';

const KindSchema = z.enum(['chat', 'stt', 'tts', 'audio']).default('chat');

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = KindSchema.safeParse(searchParams.get('kind') ?? 'chat');
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, 'Tham số kind phải là chat, stt, tts hoặc audio.');
    }

    const forceRefresh = searchParams.get('refresh') === '1';
    const models = await listModels(parsed.data, { forceRefresh });
    return Response.json({ kind: parsed.data, models });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
