import { z } from 'zod';

// Locally the values come from apps/api/.env; on Render, from the service's environment.
try {
  process.loadEnvFile();
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
}

const schema = z.object({
  PORT: z.coerce.number().int().default(3001),
  /** Render runs one long-lived process: Supabase's session pooler (port 5432). */
  DATABASE_URL: z.url(),
  /** The web's server sends it in x-internal-secret; every route but the public ones requires it. */
  INTERNAL_SECRET: z.string().min(32),
  /** The Supabase project, e.g. https://<ref>.supabase.co: its Auth proves the Google identity at sign-in. */
  SUPABASE_URL: z.url().transform((url) => url.replace(/\/+$/, '')),
  /** The project's publishable (anon) key: Supabase Auth asks for it next to the user's token. */
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  /** Signs the API's own access tokens (HS256). */
  JWT_SECRET: z.string().min(32),
  OPENROUTER_API_KEY: z.string().optional(),
  /** First model answers, the rest are fallbacks in the same request (as the web's chat). */
  OPENROUTER_MODELS: z
    .string()
    .default('anthropic/claude-haiku-5.5')
    .transform((s) => s.split(',').map((m) => m.trim()).filter(Boolean)),
  /** Web Push (notifications with the app closed). Without the three, push stays off and the socket still works. */
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().optional(),
});

/** Read once at boot: a missing or malformed value stops the API before it serves anything. */
export const env = schema.parse(process.env);
