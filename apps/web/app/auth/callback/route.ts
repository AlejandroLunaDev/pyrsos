import { type NextRequest, NextResponse } from "next/server";
import { NEXT_COOKIE, safeNext } from "@/features/auth/next";
import { signInWithIdentity, supabaseServer } from "@/features/auth/sign-in";

// Google's way back. Whatever happened, the person lands on the invite link they opened before signing in, or on the
// home page, which sends them on (onboarding, their dispatch, their team) or offers the sign-in again.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await supabaseServer();
    const { data } = await supabase.auth.exchangeCodeForSession(code);
    if (data.session) {
      try {
        await signInWithIdentity(data.session.access_token);
      } catch {
        // The API refused (banned, an identity Supabase vouched for but the API did not take): no session changes.
      } finally {
        // Supabase only proved who the person is: the session is the API's from here on.
        await supabase.auth.signOut({ scope: "local" });
      }
    }
  }
  const next = safeNext(request.cookies.get(NEXT_COOKIE)?.value);
  const response = NextResponse.redirect(new URL(next ?? "/", request.url));
  if (next) response.cookies.delete(NEXT_COOKIE);
  return response;
}
