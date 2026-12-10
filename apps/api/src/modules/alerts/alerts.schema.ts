import { z } from 'zod';
import { firesQuery } from '../fires/fires.schema.js';
import { uuid } from '../teams/teams.schema.js';

export const createAlert = z
  .object({
    baseId: uuid.optional(),
    period: firesQuery.shape.period.default('24h'),
  })
  .strict();
export type CreateAlert = z.infer<typeof createAlert>;

/** The alta fires of the period, at most this many; the 5 most urgent when there is no alta. */
export const ALERT_FIRES = { alta: 20, fallback: 5 } as const;
