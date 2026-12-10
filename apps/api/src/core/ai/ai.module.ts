import { Global, Injectable, Module } from '@nestjs/common';
import { z } from 'zod';
import { env } from '../config/env.js';

export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

export type ToolCall = {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
};

/** A function the model may call, described with a JSON Schema. */
export type Tool = {
  type: 'function';
  function: { name: string; description: string; parameters: object };
};

export const EMBEDDING_DIMENSIONS = 1024;
// shortcut: a :free model may keep what it is sent; switch to a paid embedding model before real users' data.
const EMBEDDING_MODEL = 'nvidia/nemotron-3.5-embed-1b:free';

const completion = z.object({
  model: z.string(),
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullish(),
          tool_calls: z
            .array(
              z.object({
                id: z.string(),
                type: z.literal('function').default('function'),
                function: z.object({ name: z.string(), arguments: z.string() }),
              }),
            )
            .nullish(),
        }),
      }),
    )
    .min(1),
});

const embeddings = z.object({
  data: z.array(z.object({ embedding: z.array(z.number()) })).min(1),
});

/** OpenRouter's chat completions and embeddings, plain fetch. Its output is untrusted: callers validate and cap it. */
@Injectable()
export class Ai {
  /** Plain text. Undefined when there is no key, the call fails or the answer is empty: the caller degrades. */
  async complete(
    messages: ChatMessage[],
    { maxTokens = 400, timeoutMs = 25_000 } = {},
  ): Promise<{ text: string; model: string } | undefined> {
    const answer = await this.turn(messages, [], { maxTokens, timeoutMs });
    return answer?.content
      ? { text: answer.content, model: answer.model }
      : undefined;
  }

  /** One turn that may call tools. Undefined when the call fails; the caller says so to the person. */
  async turn(
    messages: ChatMessage[],
    tools: Tool[],
    { maxTokens = 700, timeoutMs = 30_000 } = {},
  ): Promise<
    { content: string; toolCalls: ToolCall[]; model: string } | undefined
  > {
    const [model, ...fallbacks] = env.OPENROUTER_MODELS;
    const body = await this.post(
      'chat/completions',
      {
        model,
        ...(fallbacks.length > 0 && { models: [model, ...fallbacks] }),
        messages,
        ...(tools.length > 0 && { tools }),
        max_tokens: maxTokens,
        temperature: 0.2,
        reasoning: { enabled: false },
      },
      timeoutMs,
    );
    const parsed = completion.safeParse(body);
    if (!parsed.success) return undefined;
    const message = parsed.data.choices[0]!.message;
    return {
      content: message.content?.trim() ?? '',
      toolCalls: (message.tool_calls ?? []) as ToolCall[],
      model: parsed.data.model,
    };
  }

  /**
   * One vector per text, cut to 1,024 dimensions and normalized again (Nemotron answers 2,048; cosine distance stays
   * meaningful). Undefined when the call fails: memory is skipped, the conversation goes on.
   */
  async embed(texts: string[]): Promise<number[][] | undefined> {
    const body = await this.post(
      'embeddings',
      { model: EMBEDDING_MODEL, input: texts },
      20_000,
    );
    const parsed = embeddings.safeParse(body);
    if (!parsed.success || parsed.data.data.length !== texts.length)
      return undefined;
    return parsed.data.data.map(({ embedding }) => normalized(embedding));
  }

  private async post(
    path: string,
    payload: object,
    timeoutMs: number,
  ): Promise<unknown> {
    if (!env.OPENROUTER_API_KEY) return undefined;
    try {
      const response = await fetch(`https://openrouter.ai/api/v1/${path}`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        console.error(`OpenRouter ${path} ${response.status}`);
        return undefined;
      }
      return await response.json();
    } catch (error) {
      console.error(`OpenRouter ${path} failed`, (error as Error).name);
      return undefined;
    }
  }
}

/** The first 1,024 dimensions, back to length 1. */
export function normalized(embedding: number[]): number[] {
  const v = embedding.slice(0, EMBEDDING_DIMENSIONS);
  const norm = Math.hypot(...v) || 1;
  return v.map((x) => x / norm);
}

@Global()
@Module({ providers: [Ai], exports: [Ai] })
export class AiModule {}
