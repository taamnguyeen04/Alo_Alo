import fs from 'node:fs';
import path from 'node:path';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ sessionId: string; file: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { sessionId, file } = await context.params;
  if (!/^[a-z0-9-]+$/i.test(sessionId) || !/^\d+\.wav$/.test(file)) {
    return new Response('Invalid recording path', { status: 400 });
  }

  const filePath = path.join(process.cwd(), 'data', 'recordings', sessionId, file);
  if (!fs.existsSync(filePath)) {
    return new Response('Not found', { status: 404 });
  }

  const data = fs.readFileSync(filePath);
  return new Response(data, {
    status: 200,
    headers: {
      'Content-Type': 'audio/wav',
      'Cache-Control': 'private, max-age=3600'
    }
  });
}
