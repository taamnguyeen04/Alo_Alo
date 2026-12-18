import { getSettings } from '@/features/settings/api/data';
import { aiErrorResponse, AiError } from '@/lib/ai';
import { retrieveAnkiMedia } from '@/lib/anki/client';

export const runtime = 'nodejs';

function guessAudioContentType(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.ogg') || lower.endsWith('.oga')) return 'audio/ogg';
  if (lower.endsWith('.m4a') || lower.endsWith('.mp4')) return 'audio/mp4';
  if (lower.endsWith('.webm')) return 'audio/webm';
  return 'audio/mpeg';
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const file = searchParams.get('file')?.trim() ?? '';
    if (!file) {
      throw new AiError('BAD_REQUEST', 400, 'Missing file parameter');
    }

    const settings = await getSettings();
    const bytes = await retrieveAnkiMedia(file, { url: settings['anki.url'] });
    if (!bytes) {
      return Response.json({ error: { message: 'Anki media file not found' } }, { status: 404 });
    }

    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': guessAudioContentType(file),
        'Cache-Control': 'private, max-age=3600'
      }
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
