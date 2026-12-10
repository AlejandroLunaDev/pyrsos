import { z } from 'zod';

const MAX_OPS = 5;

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
