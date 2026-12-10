import type { AssistantMessage } from '@repo/contracts';
import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { Ai } from '../../core/ai/ai.module.js';
import {
  AssistantRepository,
  type ConversationRow,
  type Profile,
  type Recalled,
} from './assistant.repository.js';

/** Recent messages sent as they are; older ones live in the running summary. */
export const WINDOW = 12;
const MAX_OPS = 5;
/** Closer than this to an existing fact, an "add" is a twin: skipped. */
const TWIN_DISTANCE = 0.12;

const op = z.discriminatedUnion('op', [
  z.object({ op: z.literal('add'), text: z.string().trim().min(3).max(300) }),
  z.object({
    op: z.literal('update'),
    id: z.string(),
    text: z.string().trim().min(3).max(300),
  }),
  z.object({ op: z.literal('delete'), id: z.string() }),
]);
const extraction = z.object({
  facts: z.array(z.unknown()).default([]),
  episode: z.string().trim().max(400).nullish(),
});

export type FactOp = z.infer<typeof op>;

/**
 * The extractor's answer is untrusted: JSON only (code fences tolerated), each op checked on its own, updates and
 * deletes only on ids it was shown, at most 5 ops. Anything else is dropped, never thrown.
 */
export function parseExtraction(
  text: string,
  knownIds: Set<string>,
): { ops: FactOp[]; episode: string | null } {
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return { ops: [], episode: null };
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ops: [], episode: null };
  }
  const parsed = extraction.safeParse(raw);
  if (!parsed.success) return { ops: [], episode: null };
  const ops = parsed.data.facts
    .map((f) => op.safeParse(f))
    .flatMap((r) => (r.success ? [r.data] : []))
    .filter((o) => o.op === 'add' || knownIds.has(o.id))
    .slice(0, MAX_OPS);
  return { ops, episode: parsed.data.episode || null };
}

/**
 * The person's memory in four layers: profile (SQL), working memory (recent messages and a running summary),
 * episodes (what each conversation was about) and facts (lasting, deduplicated), both embedded for hybrid recall.
 */
@Injectable()
export class AssistantMemory {
  private readonly logger = new Logger('Memory');

  constructor(
    private readonly repository: AssistantRepository,
    private readonly ai: Ai,
  ) {}

  /** What the assistant knows before answering. */
  async context(
    userId: string,
    question: string,
  ): Promise<{ profile: Profile; recalled: Recalled[] }> {
    const [profile, vectors] = await Promise.all([
      this.repository.profile(userId),
      this.ai.embed([question]),
    ]);
    const recalled = await this.repository.recall(
      userId,
      question,
      vectors?.[0],
    );
    return { profile, recalled };
  }

  /** After a reply: facts and the episode, then the summary. Never throws: memory must not break the chat. */
  async remember(
    userId: string,
    conversation: ConversationRow,
    exchange: { user: string; assistant: string },
  ): Promise<void> {
    try {
      await this.extract(userId, conversation.id, exchange);
      await this.summarize(conversation);
    } catch (error) {
      this.logger.error(`Memory update failed: ${(error as Error).message}`);
    }
  }

  private async extract(
    userId: string,
    conversationId: string,
    exchange: { user: string; assistant: string },
  ) {
    const [vector] =
      (await this.ai.embed([`${exchange.user}\n${exchange.assistant}`])) ?? [];
    if (!vector) return;
    const nearby = await this.repository.nearestFacts(userId, vector);
    const answer = await this.ai.complete(
      [
        {
          role: 'system',
          content:
            'Você mantém a memória de longo prazo de um assistente para brigadistas. Leia a troca e os fatos já ' +
            'guardados e responda SOMENTE um JSON: {"facts":[...],"episode":"..."}. ' +
            'facts: no máximo 5 operações sobre fatos duradouros da PESSOA (papel, equipe, município, base, ' +
            'preferências, jeito de trabalhar), nunca números de focos nem dados do momento. ' +
            '{"op":"add","text":"..."} para um fato novo; {"op":"update","id":"...","text":"..."} quando um fato ' +
            'guardado mudou ou pode ser completado; {"op":"delete","id":"..."} quando a pessoa o desmentiu. ' +
            'Não adicione o que já está guardado. Frases curtas em português, em terceira pessoa. ' +
            'episode: 1 ou 2 frases sobre do que trata esta conversa até agora. Sem fatos novos, "facts":[].',
        },
        {
          role: 'user',
          content: JSON.stringify({
            fatosGuardados: nearby.map(({ id, text }) => ({ id, text })),
            pessoa: exchange.user.slice(0, 2000),
            assistente: exchange.assistant.slice(0, 2000),
          }),
        },
      ],
      { maxTokens: 400 },
    );
    if (!answer) return;
    const { ops, episode } = parseExtraction(
      answer.text,
      new Set(nearby.map((f) => f.id)),
    );
    const texts = [
      ...ops.flatMap((o) => (o.op === 'delete' ? [] : [o.text])),
      ...(episode ? [episode] : []),
    ];
    const vectors = texts.length > 0 ? await this.ai.embed(texts) : [];
    if (!vectors) return;
    let i = 0;
    for (const o of ops) {
      if (o.op === 'delete') {
        await this.repository.deleteFact(userId, o.id);
        continue;
      }
      const v = vectors[i++]!;
      if (o.op === 'update') {
        await this.repository.updateFact(userId, o.id, o.text, v);
        continue;
      }
      const [closest] = await this.repository.nearestFacts(userId, v, 1);
      if (closest && closest.distance < TWIN_DISTANCE) continue;
      await this.repository.addFact(userId, conversationId, o.text, v);
    }
    if (episode)
      await this.repository.upsertEpisode(
        userId,
        conversationId,
        episode,
        vectors[i]!,
      );
    this.logger.log(`${ops.length} fact ops${episode ? ', episode' : ''}`);
  }

  /** Folds the messages that left the window into the conversation's running summary. */
  private async summarize(conversation: ConversationRow) {
    const recent = await this.repository.messages(conversation.id, WINDOW);
    const firstInWindow = recent[0]?.id;
    if (!firstInWindow) return;
    const old = await this.repository.between(
      conversation.id,
      conversation.summarized_until,
      firstInWindow,
    );
    if (old.length < 4) return;
    const answer = await this.ai.complete(
      [
        {
          role: 'system',
          content:
            'Resuma em até 120 palavras, em português, o que já foi conversado, juntando o resumo anterior com as ' +
            'mensagens novas. Guarde decisões, lugares e pedidos; não invente nada.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            resumoAnterior: conversation.summary,
            mensagens: old.map((m: AssistantMessage) => ({
              de: m.role,
              texto: m.content.slice(0, 1000),
            })),
          }),
        },
      ],
      { maxTokens: 300 },
    );
    if (answer)
      await this.repository.setSummary(
        conversation.id,
        answer.text.slice(0, 1500),
        old.at(-1)!.id,
      );
  }
}
