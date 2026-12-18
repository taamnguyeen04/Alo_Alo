import { z } from 'zod';
import { buildChillSystemPrompt } from '@/features/chill/prompts';
import { getProfileMarkdown } from '@/features/profile/api/data';
import { aiErrorResponse, AiError, createChatTextStreamResponse, streamChat } from '@/lib/ai';
import { getTodayUsage } from '@/lib/usage';

export const runtime = 'nodejs';

const ChillReplyRequestSchema = z.object({
  topic: z.string().max(200).optional(),
  proactive: z.boolean().optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(4000)
      })
    )
    .max(40)
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = ChillReplyRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, 'Yêu cầu Chill Room không hợp lệ.');
    }

    const usage = await getTodayUsage();
    if (usage.limitReached) {
      return new Response(
        'Hey, you already hit your speaking goal for today! Great job keeping up the streak. Let us wrap up here and chat again tomorrow.',
        {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Alo-Limit-Reached': '1'
          }
        }
      );
    }

    const profile = getProfileMarkdown();
    const system = buildChillSystemPrompt({
      profile,
      topic: parsed.data.topic
    });

    const messages =
      parsed.data.proactive || parsed.data.messages.length === 0
        ? [
            ...parsed.data.messages,
            {
              role: 'user' as const,
              content: parsed.data.proactive
                ? 'It has been quiet for a bit. Gently start a fresh, light, casual topic with one short question.'
                : 'Start our casual chat with a short warm greeting and one easy question about the topic.'
            }
          ]
        : parsed.data.messages;

    const result = await streamChat({
      system,
      messages,
      maxOutputTokens: 120,
      temperature: 0.8
    });

    return createChatTextStreamResponse(result);
  } catch (err) {
    return aiErrorResponse(err);
  }
}
