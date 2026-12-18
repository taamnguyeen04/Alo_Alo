import { z } from 'zod';
import { getSettings, updateSettings } from '@/features/settings/api/data';
import { AppSettingsPatchSchema } from '@/features/settings/api/types';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const data = await getSettings();
    return Response.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load settings';
    return Response.json({ error: { message } }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = AppSettingsPatchSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        {
          error: {
            message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
          }
        },
        { status: 400 }
      );
    }

    const updated = await updateSettings(parsed.data);
    return Response.json(updated);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return Response.json({ error: { message: err.message } }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : 'Failed to update settings';
    return Response.json({ error: { message } }, { status: 500 });
  }
}
