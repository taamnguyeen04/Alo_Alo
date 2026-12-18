import { z } from 'zod';
import { aiErrorResponse, AiError, createChatTextStreamResponse, streamChat } from '@/lib/ai';

export const runtime = 'nodejs';

const EchoRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(2000)
      })
    )
    .min(1)
    .max(30)
});

const ECHO_SYSTEM_PROMPT = `You are "Alo Echo", a warm test buddy inside Alo Alo's Voice Lab.
Reply in 1-2 short natural spoken English sentences (max 30 words).
Briefly echo or react to what the user just said and ask one quick follow-up question.
No markdown, no lists, no emojis.`;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = EchoRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, 'Danh sách tin nhắn không hợp lệ.');
    }

    const result = await streamChat({
      system: ECHO_SYSTEM_PROMPT,
      messages: parsed.data.messages,
      maxOutputTokens: 120,
      temperature: 0.7
    });

    return createChatTextStreamResponse(result);
  } catch (err) {
    return aiErrorResponse(err);
  }
}
