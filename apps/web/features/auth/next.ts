/** Where to go after signing in. Only an invite link: anything else would make the sign-in an open redirect. */
export const NEXT_COOKIE = "next";

export function safeNext(value: unknown): string | null {
  return typeof value === "string" && /^\/convite\/[A-Za-z0-9_-]{20,200}$/.test(value) ? value : null;
}
