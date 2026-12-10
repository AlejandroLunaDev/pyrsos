import { z } from 'zod';

export const sendMessage = z
  .object({
    message: z.string().trim().min(1).max(2000),
    conversationId: z.uuid().optional(),
    teamId: z.uuid().optional(),
  })
  .strict();
export type SendMessage = z.infer<typeof sendMessage>;
