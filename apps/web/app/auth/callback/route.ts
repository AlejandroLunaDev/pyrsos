import { type NextRequest, NextResponse } from "next/server";
import { signInWithIdentity, supabaseServer } from "@/features/auth/sign-in";

// Google's way back. Whatever happened, the person lands on /me, which shows the account or offers the sign-in again
// when it was cancelled or refused. A guest whose Google already had an account lands told so (?account=existing).
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  let existing = false;
  if (code) {
    const supabase = await supabaseServer();
    const { data } = await supabase.auth.exchangeCodeForSession(code);
    if (data.session) {
      try {
        existing = await signInWithIdentity(data.session.access_token);
      } catch {
        // The API refused (banned, an identity Supabase vouched for but the API did not take): no session changes.
      } finally {
        // Supabase only proved who the person is: the session is the API's from here on.
        await supabase.auth.signOut({ scope: "local" });
      }
    }
  }
  return NextResponse.redirect(new URL(existing ? "/me?account=existing" : "/me", request.url));
}
