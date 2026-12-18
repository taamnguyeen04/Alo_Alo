import { extractText } from 'unpdf';

export const runtime = 'nodejs';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_OUTPUT_CHARS = 15_000;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return Response.json({ error: { message: 'Missing file in form data' } }, { status: 400 });
    }
    if (file.size === 0) {
      return Response.json({ error: { message: 'File is empty' } }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return Response.json({ error: { message: 'File exceeds 10 MB limit' } }, { status: 400 });
    }

    const name = file.name.toLowerCase();
    let extracted = '';

    if (name.endsWith('.pdf') || file.type === 'application/pdf') {
      const buffer = new Uint8Array(await file.arrayBuffer());
      const res = await extractText(buffer, { mergePages: true });
      extracted = Array.isArray(res.text) ? res.text.join('\n\n') : String(res.text ?? '');
    } else if (name.endsWith('.txt') || name.endsWith('.md') || file.type.startsWith('text/')) {
      extracted = await file.text();
    } else {
      return Response.json(
        { error: { message: 'Only PDF, TXT, and MD files are supported.' } },
        { status: 400 }
      );
    }

    const cleaned = extracted
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    const truncated = cleaned.length > MAX_OUTPUT_CHARS;
    const text = truncated ? cleaned.slice(0, MAX_OUTPUT_CHARS) : cleaned;

    return Response.json({
      fileName: file.name,
      text,
      truncated,
      charCount: text.length
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to extract text from file';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
