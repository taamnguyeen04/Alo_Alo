import { z } from 'zod';
import { getSettings } from '@/features/settings/api/data';
import { aiErrorResponse, AiError } from '@/lib/ai';
import { checkAnkiStatus, fetchAnkiSprintCards } from '@/lib/anki/client';

export const runtime = 'nodejs';

const SprintRequestSchema = z.object({
  deck: z.string().trim().optional(),
  filter: z.enum(['new_and_due', 'new', 'due', 'leech']).optional(),
  limit: z.number().int().min(1).max(100).optional()
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = SprintRequestSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, parsed.error.issues.map((i) => i.message).join('; '));
    }

    const settings = await getSettings();
    let deck = parsed.data.deck !== undefined ? parsed.data.deck : settings['anki.deck'];
    const filter = parsed.data.filter ?? settings['anki.filter'];
    const limit = parsed.data.limit ?? settings['anki.cardsPerSprint'];

    if (!deck) {
      const status = await checkAnkiStatus({ url: settings['anki.url'] });
      if (!status.connected) {
        throw new AiError(
          'UPSTREAM_ERROR',
          503,
          status.error || 'Chưa kết nối được Anki Desktop (AnkiConnect).'
        );
      }
      deck = status.selectedDeck;
    }

    const cards = await fetchAnkiSprintCards({
      deck,
      filter,
      limit,
      url: settings['anki.url']
    });

    return Response.json({
      deck,
      filter,
      limit,
      totalFetched: cards.length,
      cards
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
