import type {
  AssistantMessage,
  Conversation,
  Memories,
  Memory,
} from '@repo/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { one, SQL, type Sql } from '../../core/database/database.module.js';

export type ConversationRow = {
  id: string;
  team_id: string | null;
  summary: string | null;
  summarized_until: number;
};
export type Recalled = { id: string; kind: 'fact' | 'episode'; text: string };

/** The layer-1 memory: who the person is, straight from their account and teams. */
export type Profile = {
  name: string | null;
  intent: string | null;
  home: string | null;
  teams: { id: string; name: string; municipality: string; roles: string[] }[];
};

const MESSAGE_COLUMNS = (sql: Sql) => sql`
  id::int as id, role, content, to_json(created_at) #>> '{}' as "createdAt"`;
const MEMORY_COLUMNS = (sql: Sql) => sql`
  id, text, to_json(created_at) #>> '{}' as "createdAt", to_json(updated_at) #>> '{}' as "updatedAt"`;
const vector = (v: number[]) => `[${v.join(',')}]`;

@Injectable()
export class AssistantRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  async profile(userId: string): Promise<Profile> {
    return one(
      await this.sql<Profile[]>`
        select u.name, u.intent, case when mu.id is null then null else mu.name || ' (' || mu.uf || ')' end as home,
          coalesce((
            select json_agg(json_build_object('id', t.id, 'name', t.name,
              'municipality', tm.name || ' (' || tm.uf || ') id ' || tm.id, 'roles', r.roles) order by t.created_at)
            from public.teams t
            join public.municipalities tm on tm.id = t.municipality_id
            join (select team_id, array_agg(role order by role) as roles from public.team_members
                  where user_id = ${userId} group by team_id) r on r.team_id = t.id
          ), '[]') as teams
        from public.users u left join public.municipalities mu on mu.id = u.home_municipality_id
        where u.id = ${userId}`,
    );
  }

  async createConversation(
    userId: string,
    teamId: string | null,
    title: string,
  ): Promise<ConversationRow> {
    return one(
      await this.sql<ConversationRow[]>`
        insert into public.conversations (user_id, team_id, title) values (${userId}, ${teamId}, ${title})
        returning id, team_id, summary, summarized_until::int as summarized_until`,
    );
  }

  /** Undefined also when it is someone else's. */
  async conversation(
    id: string,
    userId: string,
  ): Promise<ConversationRow | undefined> {
    const [row] = await this.sql<ConversationRow[]>`
      select id, team_id, summary, summarized_until::int as summarized_until from public.conversations
      where id = ${id} and user_id = ${userId}`;
    return row;
  }

  conversations(userId: string): Promise<Conversation[]> {
    return this.sql<Conversation[]>`
      select id, title, team_id as "teamId", to_json(updated_at) #>> '{}' as "updatedAt"
      from public.conversations where user_id = ${userId} order by updated_at desc, id limit 30`;
  }

  async addMessage(
    conversationId: string,
    role: 'user' | 'assistant',
    content: string,
  ): Promise<AssistantMessage> {
    const [message] = await Promise.all([
      this.sql<AssistantMessage[]>`
        insert into public.conversation_messages (conversation_id, role, content)
        values (${conversationId}, ${role}, ${content})
        returning ${MESSAGE_COLUMNS(this.sql)}`,
      this.sql`update public.conversations set updated_at = now() where id = ${conversationId}`,
    ]);
    return one(message);
  }

  /** Oldest first. */
  async messages(conversationId: string, limit = 200): Promise<AssistantMessage[]> {
    const rows = await this.sql<AssistantMessage[]>`
      select ${MESSAGE_COLUMNS(this.sql)} from public.conversation_messages
      where conversation_id = ${conversationId} order by id desc limit ${limit}`;
    return rows.reverse();
  }

  /** Messages after `after` and before `before`, oldest first: what the running summary has not absorbed yet. */
  between(
    conversationId: string,
    after: number,
    before: number,
  ): Promise<AssistantMessage[]> {
    return this.sql<AssistantMessage[]>`
      select ${MESSAGE_COLUMNS(this.sql)} from public.conversation_messages
      where conversation_id = ${conversationId} and id > ${after} and id < ${before} order by id`;
  }

  async setSummary(conversationId: string, summary: string, until: number) {
    await this.sql`
      update public.conversations set summary = ${summary}, summarized_until = ${until} where id = ${conversationId}`;
  }

  /**
   * Hybrid recall: meaning (cosine over the embeddings), words (trigram word similarity) and, for episodes, recency
   * (half-life about a week). The best 6 facts and 3 episodes. Without a vector, words and recency only.
   */
  recall(
    userId: string,
    text: string,
    embedding: number[] | undefined,
  ): Promise<Recalled[]> {
    const sql = this.sql;
    const semantic = embedding
      ? sql`(1 - (m.embedding operator(extensions.<=>) ${vector(embedding)}::extensions.halfvec))`
      : sql`0`;
    return sql<Recalled[]>`
      select id, kind, text from (
        select m.id, m.kind, m.text,
          row_number() over (partition by m.kind order by
            0.7 * ${semantic} + 0.3 * extensions.word_similarity(${text}, m.text)
            + case when m.kind = 'episode'
                then 0.15 * exp(-extract(epoch from now() - m.updated_at) / 604800) else 0 end desc,
            m.updated_at desc) as rank
        from public.memories m where m.user_id = ${userId}
      ) ranked
      where (kind = 'fact' and rank <= 6) or (kind = 'episode' and rank <= 3)
      order by kind, rank`;
  }

  /** The facts closest in meaning to a text: what the extractor may update or delete instead of adding a twin. */
  nearestFacts(
    userId: string,
    embedding: number[],
    limit = 8,
  ): Promise<{ id: string; text: string; distance: number }[]> {
    return this.sql<{ id: string; text: string; distance: number }[]>`
      select id, text, (embedding operator(extensions.<=>) ${vector(embedding)}::extensions.halfvec)::float8 as distance
      from public.memories where user_id = ${userId} and kind = 'fact'
      order by embedding operator(extensions.<=>) ${vector(embedding)}::extensions.halfvec limit ${limit}`;
  }

  async addFact(userId: string, conversationId: string, text: string, embedding: number[]) {
    await this.sql`
      insert into public.memories (user_id, kind, text, embedding, conversation_id)
      values (${userId}, 'fact', ${text}, ${vector(embedding)}::extensions.halfvec, ${conversationId})`;
  }

  async updateFact(userId: string, id: string, text: string, embedding: number[]) {
    await this.sql`
      update public.memories set text = ${text}, embedding = ${vector(embedding)}::extensions.halfvec, updated_at = now()
      where id = ${id} and user_id = ${userId} and kind = 'fact'`;
  }

  async deleteFact(userId: string, id: string) {
    await this.sql`delete from public.memories where id = ${id} and user_id = ${userId} and kind = 'fact'`;
  }

  /** One episode per conversation, rewritten as it goes on. */
  async upsertEpisode(userId: string, conversationId: string, text: string, embedding: number[]) {
    await this.sql`
      insert into public.memories (user_id, kind, text, embedding, conversation_id)
      values (${userId}, 'episode', ${text}, ${vector(embedding)}::extensions.halfvec, ${conversationId})
      on conflict (conversation_id) where kind = 'episode'
      do update set text = excluded.text, embedding = excluded.embedding, updated_at = now()`;
  }

  async memories(userId: string): Promise<Memories> {
    const [facts, episodes] = await Promise.all([
      this.sql<Memory[]>`
        select ${MEMORY_COLUMNS(this.sql)} from public.memories where user_id = ${userId} and kind = 'fact'
        order by updated_at desc limit 100`,
      this.sql<Memory[]>`
        select ${MEMORY_COLUMNS(this.sql)} from public.memories where user_id = ${userId} and kind = 'episode'
        order by updated_at desc limit 50`,
    ]);
    return { facts, episodes };
  }

  async deleteMemory(userId: string, id: string): Promise<boolean> {
    const rows = await this.sql`
      delete from public.memories where id = ${id} and user_id = ${userId} returning id`;
    return rows.length > 0;
  }
}
