import { z } from 'zod';
import { buildInterviewPlanPrompt } from '@/features/interview/prompts';
import {
  InterviewConfigSchema,
  InterviewQuestionSchema,
  QuestionPlanSchema,
  type QuestionPlan
} from '@/features/interview/schemas';
import { getProfileMarkdown } from '@/features/profile/api/data';
import { aiErrorResponse, AiError, generateStructured } from '@/lib/ai';
import { getDb, schema } from '@/lib/db/client';
import { addDailyUsage } from '@/lib/usage';

export const runtime = 'nodejs';

const PlanRequestSchema = z.object({
  config: InterviewConfigSchema,
  title: z.string().trim().max(200).optional(),
  customQuestions: z.array(InterviewQuestionSchema).min(1).max(15).optional()
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = PlanRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError(
        'BAD_REQUEST',
        400,
        parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
      );
    }

    const { config, customQuestions } = parsed.data;
    let plan: QuestionPlan;
    let costUsd = 0;

    if (customQuestions && customQuestions.length > 0) {
      plan = { questions: customQuestions };
    } else {
      const profile = getProfileMarkdown();
      const { system, prompt } = buildInterviewPlanPrompt({ config, profile });
      const generated = await generateStructured({
        schema: QuestionPlanSchema,
        system,
        prompt,
        role: 'eval',
        maxOutputTokens: 2400
      });
      plan = generated.data;
      costUsd = generated.costUsd;
    }

    const db = await getDb();
    const sessionId = crypto.randomUUID();
    const title =
      parsed.data.title ||
      `AI Interview (${config.level.toUpperCase()} · ${config.topics.slice(0, 2).join(', ')})`;

    await db.insert(schema.sessions).values({
      id: sessionId,
      room: 'interview',
      title,
      config: {
        interviewConfig: config,
        plan
      },
      status: 'active',
      startedAt: new Date(),
      speakingMs: 0,
      costUsd
    });

    if (costUsd > 0) {
      await addDailyUsage({ room: 'interview', costUsd });
    }

    return Response.json({ sessionId, plan, title }, { status: 201 });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
