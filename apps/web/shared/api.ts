import "server-only";
import { cacheLife, cacheTag, io } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { internalHeaders, readAuthConfig } from "@/features/auth/config";
import { errorCode } from "@/features/auth/refresh";
import { getSession } from "@/features/auth/session";

// Full mode: this server is the only caller of apps/api, and the browser never sees API_URL, INTERNAL_SECRET or a
// token. Web-only mode: this file goes away with apps/api and features/auth.

/** A call the API refused: its status and the `code` of its error body. Branch on `code`, never on the message. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    path: string,
  ) {
    super(`${path} answered ${status} ${code}`);
  }
}

/**
 * `query` drops undefined values, so a parsed searchParams object can go as is. `token`: the session just opened in
 * this same action, which the request's cookies do not hold yet.
 */
type Init = { method?: string; body?: unknown; query?: Record<string, string | number | undefined>; token?: string };

async function call<T>(path: string, init: Init, extra: Record<string, string>): Promise<T> {
  const config = readAuthConfig();
  const url = new URL(`${config.apiUrl}${path}`);
  for (const [key, value] of Object.entries(init.query ?? {})) if (value !== undefined) url.searchParams.set(key, String(value));

  const response = await fetch(url, {
    method: init.method ?? "GET",
    headers: { "x-internal-secret": config.internalSecret, ...extra, ...(init.body !== undefined && { "content-type": "application/json" }) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(response.status, (await errorCode(response)) ?? "unknown", path);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/**
 * The API in the person's name, with the browser's IP and user agent. With no session, or one the API no longer
 * honors (ended, or the person banned), the person goes back to the home page.
 */
export async function api<T>(path: string, init: Init = {}): Promise<T> {
  await io(); // opening the session reads the clock: never during a prerender
  const token = init.token ?? (await getSession())?.accessToken;
  if (!token) redirect("/");
  try {
    return await call<T>(path, init, { ...internalHeaders(readAuthConfig(), await headers()), authorization: `Bearer ${token}` });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.code === "user_banned")) redirect("/");
    throw error;
  }
}

/** The tag on every read of the person's own data: each action that changes it calls updateTag(MINE). */
export const MINE = "mine";

/**
 * A read of the person's own data that a page can show again without waiting: the router keeps the page for five
 * minutes, and an action that changes the data drops it (updateTag(MINE)). Never kept on the server across requests.
 */
export async function mine<T>(path: string): Promise<T> {
  "use cache: private";
  cacheLife({ stale: 300 });
  cacheTag(MINE);
  return api<T>(path);
}

/**
 * The API's sign-in routes, which answer a refusal instead of sending the person anywhere: the browser's IP counts
 * their rate limit, and the session the caller names (or none) goes along.
 */
export async function authApi<T>(path: string, token: string | null, init: Init = {}): Promise<T> {
  return call<T>(path, init, { ...internalHeaders(readAuthConfig(), await headers()), ...(token ? { authorization: `Bearer ${token}` } : {}) });
}

/**
 * The API with no person, for reads every visitor shares (the route must be `@Public()` in the API): it never reads
 * the request, so a `use cache` function can call it and the cache key holds no token.
 */
export function publicApi<T>(path: string, init: Pick<Init, "query"> = {}): Promise<T> {
  return call<T>(path, init, {});
}
