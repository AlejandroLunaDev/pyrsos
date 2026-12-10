"use server";

import { updateTag } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { MINE, authApi } from "@/shared/api";
import { clearSession, getSession } from "./session";
import { NEXT_COOKIE, safeNext } from "./next";
import { ensureGuest, supabaseServer } from "./sign-in";

/** An invite link opened before signing in: kept for the way back (10 minutes). */
async function keepNext(form?: FormData): Promise<string | null> {
  const next = safeNext(form?.get("next"));
  if (next) (await cookies()).set(NEXT_COOKIE, next, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600, secure: process.env.NODE_ENV === "production" });
  return next;
}

/** Google through Supabase, back to /auth/callback, where the API opens its own session (keeping or replacing a guest's). */
export async function signInWithGoogle(form?: FormData): Promise<void> {
  await keepNext(form);
  const origin = (await headers()).get("origin");
  if (!origin) throw new Error("A sign-in needs the page's origin");
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${origin}/auth/callback` } });
  if (error || !data.url) throw error ?? new Error("Supabase gave no Google URL");
  redirect(data.url);
}

/** A session with no account yet: signing in with Google later keeps what the guest did. */
export async function continueAsGuest(form?: FormData): Promise<void> {
  const next = safeNext(form?.get("next"));
  await ensureGuest();
  updateTag(MINE);
  redirect(next ?? "/");
}

/** The API ends this session, the cookie goes, and the person is back on the home page. */
export async function signOut(): Promise<void> {
  const session = await getSession().catch(() => null);
  // A session the API already ended, or an API that is down, must not keep the person signed in here.
  if (session) await authApi("/auth/logout", session.accessToken, { method: "POST" }).catch(() => undefined);
  await clearSession();
  updateTag(MINE);
  redirect("/");
}
