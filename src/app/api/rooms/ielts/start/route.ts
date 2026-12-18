import { generateFreshIeltsScript } from '@/features/ielts/bank';
import { IeltsTestConfigSchema } from '@/features/ielts/schemas';
import { getSettings } from '@/features/settings/api/data';
import { aiErrorResponse, AiError } from '@/lib/ai';
import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

const MODE_LABELS = {
  full: 'IELTS Full Mock',
  part1: 'IELTS Part 1 Drill',
  part2: 'IELTS Part 2 Drill',
  part3: 'IELTS Part 3 Drill'
} as const;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const settings = await getSettings();
    const parsed = IeltsTestConfigSchema.safeParse({
      feedbackLanguage: settings['feedback.language'],
      ...(body && typeof body === 'object' ? body : {})
    });
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, 'Invalid IELTS test configuration.');
    }

    const script = await generateFreshIeltsScript(parsed.data.mode);
    const db = await getDb();
    const sessionId = crypto.randomUUID();
    const title = `${MODE_LABELS[parsed.data.mode]} · ${script.part23.cueCard.title.slice(0, 48)}`;

    await db.insert(schema.sessions).values({
      id: sessionId,
      room: 'ielts',
      title,
      config: {
        testConfig: parsed.data,
        script
      },
      status: 'active',
      startedAt: new Date(),
      speakingMs: 0,
      costUsd: 0
    });

    return Response.json({ sessionId, script, title }, { status: 201 });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
