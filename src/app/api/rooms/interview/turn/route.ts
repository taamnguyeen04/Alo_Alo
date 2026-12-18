import { z } from 'zod';
import { buildInterviewTurnPrompt } from '@/features/interview/prompts';
import { InterviewQuestionSchema, TurnDecisionSchema } from '@/features/interview/schemas';
import { aiErrorResponse, AiError, generateStructured } from '@/lib/ai';

export const runtime = 'nodejs';

const TurnRequestSchema = z.object({
  question: InterviewQuestionSchema,
  answers: z.array(z.string()).max(15),
  followUpsUsed: z.number().int().min(0).max(5),
  maxFollowUps: z.number().int().min(1).max(5),
  strictness: z.enum(['friendly', 'standard', 'strict']),
  isLastQuestion: z.boolean(),
  hintRequested: z.boolean().optional()
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = TurnRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, parsed.error.issues.map((i) => i.message).join('; '));
    }

    const { system, prompt } = buildInterviewTurnPrompt(parsed.data);
    const generated = await generateStructured({
      schema: TurnDecisionSchema,
      system,
      prompt,
      role: 'chat',
      maxOutputTokens: 600,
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
