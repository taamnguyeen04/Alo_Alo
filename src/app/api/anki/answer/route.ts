import { z } from 'zod';
import { getSettings } from '@/features/settings/api/data';
import { aiErrorResponse, AiError } from '@/lib/ai';
import { answerAnkiCard } from '@/lib/anki/client';

export const runtime = 'nodejs';

const AnswerSchema = z.object({
  cardId: z.number().int().positive(),
  ease: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = AnswerSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, 'cardId hoặc mức đánh giá ease (1-4) không hợp lệ.');
    }

    const settings = await getSettings();
    const res = await answerAnkiCard(parsed.data.cardId, parsed.data.ease, {
      url: settings['anki.url']
    });

    return Response.json(res);
  } catch (err) {
    return aiErrorResponse(err);
  }
}
