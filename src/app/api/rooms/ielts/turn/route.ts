import { z } from 'zod';
import { buildIeltsPart3ExaminerPrompt } from '@/features/ielts/prompts';
import { IeltsPart3TurnSchema } from '@/features/ielts/schemas';
import { aiErrorResponse, AiError, generateStructured } from '@/lib/ai';

export const runtime = 'nodejs';

const Part3TurnRequestSchema = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
  followUpUsed: z.boolean(),
  remainingSeconds: z.number()
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = Part3TurnRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, 'Invalid Part 3 turn payload');
    }

    const { system, prompt } = buildIeltsPart3ExaminerPrompt(parsed.data);
    const generated = await generateStructured({
      schema: IeltsPart3TurnSchema,
      system,
      prompt,
      role: 'chat',
      maxOutputTokens: 160,
      temperature: 0.3
    });

    return Response.json({
      decision: generated.data,
      model: generated.model,
      costUsd: generated.costUsd
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
