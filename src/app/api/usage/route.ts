import { getTodayUsage } from '@/lib/usage';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const summary = await getTodayUsage();
    return Response.json(summary);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load daily usage';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
