import type { DispatchStatus } from '@repo/contracts';
import { z } from 'zod';

const STATUSES = [
  'enviado',
  'a_caminho',
  'no_local',
  'concluido',
  'falso_alarme',
] as const satisfies readonly DispatchStatus[];
export const CLOSED: readonly DispatchStatus[] = ['concluido', 'falso_alarme'];
const STEP: Record<DispatchStatus, number> = {
  enviado: 0,
  a_caminho: 1,
  no_local: 2,
  concluido: 3,
  falso_alarme: 3,
};

/**
 * A closed dispatch never reopens. An assignee only moves it forward (or closes it); a coordinator can also send it
 * back a step, e.g. when the team turned around.
 */
export function canChangeStatus(
  from: DispatchStatus,
  to: DispatchStatus,
  asCoordinator: boolean,
): boolean {
  if (CLOSED.includes(from) || from === to) return false;
  return asCoordinator || STEP[to] > STEP[from];
}

const lat = z.number().min(-90).max(90);
const lon = z.number().min(-180).max(180);
const fireId = z.string().trim().min(1).max(64);

const assignees = z
  .array(z.uuid())
  .min(1)
  .max(20)
  .transform((ids) => [...new Set(ids)]);

/** To a fire, or to a place that is not one (lat, lon). */
export const createDispatch = z.union([
  z.object({ fireId, assignees }).strict(),
  z.object({ lat, lon, assignees }).strict(),
]);
export type CreateDispatch = z.infer<typeof createDispatch>;

export const updateStatus = z.object({ status: z.enum(STATUSES) }).strict();
export const updateDestination = z.union([
  z.object({ fireId }).strict(),
  z.object({ lat, lon }).strict(),
]);
export type UpdateDestination = z.infer<typeof updateDestination>;

export const newMessage = z
  .object({ body: z.string().trim().min(1).max(500) })
  .strict();
export const messagesQuery = z.object({
  after: z.coerce.number().int().min(0).default(0),
});

export const dispatchesQuery = z.object({
  state: z.enum(['open', 'closed']).default('open'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type DispatchesQuery = z.infer<typeof dispatchesQuery>;

/** Rounded to ~10 m before it is stored: enough to find someone, no more. */
export const location = z
  .object({ lat, lon, accuracy: z.number().min(0).max(100_000).optional() })
  .strict()
  .transform((l) => ({
    lat: Number(l.lat.toFixed(4)),
    lon: Number(l.lon.toFixed(4)),
    accuracy: l.accuracy ?? null,
  }));
