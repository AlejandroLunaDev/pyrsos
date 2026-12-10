import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { streamText } from "ai";
import { SYSTEM_PROMPT } from "@/features/chat/prompt";

export const maxDuration = 60;

// Same provider setup as Arandu: OpenRouter, first model answers, the rest are fallbacks within the same request.
const openrouter = createOpenAICompatible({
  name: "openrouter",
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});
const [modelId = "anthropic/claude-haiku-5.5", ...fallbacks] = (process.env.OPENROUTER_MODELS ?? "")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

type ChatMessage = { role: "user" | "assistant"; content: string };

function parseMessages(body: unknown): ChatMessage[] | null {
  const messages = (body as { messages?: unknown })?.messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 50) return null;
  for (const m of messages) {
    if (
      (m?.role !== "user" && m?.role !== "assistant") ||
      typeof m?.content !== "string" ||
      m.content.length === 0 ||
      m.content.length > 8000
    ) {
      return null;
    }
  }
  return messages as ChatMessage[];
}

export async function POST(request: Request) {
  const messages = parseMessages(await request.json().catch(() => null));
  if (!messages) {
    return Response.json({ error: "Send { messages: [{ role, content }] }" }, { status: 400 });
  }

  const result = streamText({
    model: openrouter(modelId),
    system: SYSTEM_PROMPT,
    messages,
    maxOutputTokens: 1000,
    abortSignal: request.signal,
    providerOptions: {
      openrouter: { reasoning: { enabled: false }, ...(fallbacks.length > 0 && { models: [modelId, ...fallbacks] }) },
    },
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      for await (const part of result.fullStream) {
        if (part.type === "text-delta") controller.enqueue(encoder.encode(part.text));
        if (part.type === "error") {
          console.error("chat stream failed", part.error);
          controller.enqueue(encoder.encode("\n[Erro ao gerar a resposta. Tente de novo.]"));
        }
      }
      controller.close();
    },
  });

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
