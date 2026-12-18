import { aiErrorResponse, AiError, transcribe } from '@/lib/ai';

export const runtime = 'nodejs';

const MAX_AUDIO_BYTES = 20 * 1024 * 1024;

function inferFormat(file: File): 'wav' | 'mp3' | 'webm' | 'ogg' | 'm4a' | 'flac' {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  if (name.endsWith('.mp3') || type.includes('mpeg')) return 'mp3';
  if (name.endsWith('.webm') || type.includes('webm')) return 'webm';
  if (name.endsWith('.ogg') || type.includes('ogg')) return 'ogg';
  if (name.endsWith('.m4a') || type.includes('mp4')) return 'm4a';
  if (name.endsWith('.flac') || type.includes('flac')) return 'flac';
  return 'wav';
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      throw new AiError('BAD_REQUEST', 400, 'Thiếu file âm thanh trong trường "file".');
    }
    if (file.size === 0) {
      throw new AiError('BAD_REQUEST', 400, 'File âm thanh rỗng.');
    }
    if (file.size > MAX_AUDIO_BYTES) {
      throw new AiError('BAD_REQUEST', 400, 'File âm thanh vượt quá giới hạn 20 MB.');
    }

    const withTimestamps = formData.get('withTimestamps') === '1';
    const modelField = formData.get('model');
    const model =
      typeof modelField === 'string' && modelField.trim() ? modelField.trim() : undefined;

    const buffer = await file.arrayBuffer();
    const result = await transcribe(buffer, {
      model,
      format: inferFormat(file),
      withTimestamps
    });

    return Response.json({
      ...result,
      ms: Date.now() - startedAt
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
