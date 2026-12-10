import { Global, Injectable, Module } from '@nestjs/common';
import { z } from 'zod';
import { env } from '../config/env.js';

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

const completion = z.object({
  model: z.string(),
  choices: z
    .array(z.object({ message: z.object({ content: z.string() }) }))
    .min(1),
});

/** OpenRouter's chat completions, plain fetch. Its output is untrusted text: callers validate and cap it. */
@Injectable()
export class Ai {
  /** Undefined when there is no key, the call fails or the answer is not what was expected: the caller degrades. */
  async complete(
    messages: ChatMessage[],
    { maxTokens = 400, timeoutMs = 25_000 } = {},
  ): Promise<{ text: string; model: string } | undefined> {
    if (!env.OPENROUTER_API_KEY) return undefined;
    const [model, ...fallbacks] = env.OPENROUTER_MODELS;
    try {
      const response = await fetch(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            model,
            ...(fallbacks.length > 0 && { models: [model, ...fallbacks] }),
            messages,
            max_tokens: maxTokens,
            temperature: 0.3,
            reasoning: { enabled: false },
          }),
          signal: AbortSignal.timeout(timeoutMs),
        },
      );
      if (!response.ok) {
        console.error(`OpenRouter ${response.status}`);
        return undefined;
      }
      const parsed = completion.safeParse(await response.json());
      const text = parsed.success
        ? parsed.data.choices[0]!.message.content.trim()
        : '';
      return text ? { text, model: parsed.data!.model } : undefined;
    } catch (error) {
      console.error('OpenRouter call failed', (error as Error).name);
      return undefined;
    }
  }
}

@Global()
@Module({ providers: [Ai], exports: [Ai] })
export class AiModule {}
