import {
  getProfilePayload,
  resetProfileMarkdown,
  saveProfileMarkdown
} from '@/features/profile/api/data';
import { ProfileUpdateSchema } from '@/features/profile/api/types';

export const runtime = 'nodejs';

export async function GET() {
  try {
    return Response.json(getProfilePayload());
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load profile';
    return Response.json({ error: { message } }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = ProfileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: { message: parsed.error.issues.map((i) => i.message).join('; ') } },
        { status: 400 }
      );
    }
    return Response.json(saveProfileMarkdown(parsed.data.content));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save profile';
    return Response.json({ error: { message } }, { status: 500 });
  }
}

export async function POST() {
  try {
    return Response.json(resetProfileMarkdown());
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to reset profile';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
