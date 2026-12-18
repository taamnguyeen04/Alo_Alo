import { checkAnkiStatus, getModelFields } from '@/lib/anki/client';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url')?.trim() || undefined;
  const deck = searchParams.get('deck') ?? undefined;
  const model = searchParams.get('model')?.trim() || undefined;

  const status = await checkAnkiStatus({ url, deck });
  let modelFields: string[] = [];

  if (status.connected && model && status.models.includes(model)) {
    modelFields = await getModelFields(model, { url: status.url }).catch(() => []);
  }

  return Response.json({
    ...status,
    modelFields
  });
}
