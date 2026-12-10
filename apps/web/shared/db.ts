import "server-only";
import postgres from "postgres";

// Web-only mode: the server reads Postgres itself. In full mode the API owns the database and this file goes away.
// Vercel functions are short-lived, so DATABASE_URL is Supabase's transaction pooler (port 6543), which does not
// support prepared statements: hence `prepare: false`.
let client: postgres.Sql | undefined;

/** The one postgres.js client of this server. Throws on the first query, not at build time, when the URL is missing. */
export function db(): postgres.Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  client ??= postgres(url, { prepare: false, max: 5, idle_timeout: 20, connect_timeout: 10 });
  return client;
}

/** `s` as a literal inside LIKE/ILIKE: its %, _ and \ match themselves. */
export const likeLiteral = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
