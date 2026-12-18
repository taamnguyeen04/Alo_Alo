import crypto from 'node:crypto';
import { z } from 'zod';
import { getSettings } from '@/features/settings/api/data';
import { aiErrorResponse, AiError, synthesize } from '@/lib/ai';
import { pushNoteToAnki } from '@/lib/anki/client';

export const runtime = 'nodejs';

const PushVocabSchema = z.object({
  term: z.string().trim().min(1).max(160),
  meaning: z.string().trim().min(1).max(600),
  example: z.string().trim().max(600).optional(),
  deckName: z.string().trim().max(120).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(8).optional(),
  withAudio: z.boolean().default(true)
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = PushVocabSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, parsed.error.issues.map((i) => i.message).join('; '));
    }

    const settings = await getSettings();
    const deckName = parsed.data.deckName || settings['anki.deck'] || 'Alo_Alo';
    const modelName = settings['anki.pushModel'] || 'Basic';
    const frontField = settings['anki.pushFrontField'] || 'Front';
    const backField = settings['anki.pushBackField'] || 'Back';

    let audioBase64: string | undefined;
    let audioFilename: string | undefined;

    if (parsed.data.withAudio) {
      try {
        const tts = await synthesize(parsed.data.term);
        const buf = Buffer.from(await tts.response.arrayBuffer());
        audioBase64 = buf.toString('base64');
        const slug = crypto
          .createHash('sha1')
          .update(parsed.data.term.toLowerCase())
          .digest('hex')
          .slice(0, 12);
        audioFilename = `alo-${slug}.mp3`;
      } catch {
        // Non-fatal: push the note even if TTS temporarily fails.
      }
    }

    const res = await pushNoteToAnki({
      deckName,
      modelName,
      frontField,
      backField,
      term: parsed.data.term,
      meaning: parsed.data.meaning,
      example: parsed.data.example,
      audioBase64,
      audioFilename,
      tags: parsed.data.tags ?? ['alo-alo'],
      url: settings['anki.url']
    });

    return Response.json({
      ok: true,
      noteId: res.noteId,
      deckName,
      hasAudio: Boolean(audioFilename)
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
