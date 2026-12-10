import { GuestButton, SignInButton } from "@/features/auth/components/auth-buttons";
import { getSession } from "@/features/auth/session";
import { Mascot } from "@/shared/ui/mascot";
import { AcceptButton } from "../components/accept-button";

/** An invite link: signed in, one tap joins; signed out, sign in first and open the link again. */
export async function AcceptPage({ token }: { token: string }) {
  const session = await getSession();
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <Mascot priority={null} size={110} />
      <h1 className="font-display text-2xl font-extrabold">Convite para uma brigada</h1>
      {session ? (
        <AcceptButton token={token} />
      ) : (
        <>
          {/* shortcut: sign-in lands on /me, not back here; carry the token through the callback if people get lost */}
          <p className="text-sm font-semibold text-muted">Entre primeiro e depois abra este link de novo.</p>
          <div className="flex w-full flex-col gap-2">
            <SignInButton />
            <GuestButton />
          </div>
        </>
      )}
    </main>
  );
}
