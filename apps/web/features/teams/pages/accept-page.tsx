import { Entry } from "@/features/auth/components/entry";
import { safeNext } from "@/features/auth/next";
import { getSession } from "@/features/auth/session";
import { Mascot } from "@/shared/ui/mascot";
import { AcceptButton } from "../components/accept-button";

/** An invite link: signed in, one tap joins; signed out, sign in first and come back here. */
export async function AcceptPage({ token }: { token: string }) {
  if (!(await getSession())) return <Entry next={safeNext(`/convite/${token}`) ?? undefined} />;
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <Mascot priority={null} size={96} />
      <h1 className="font-display text-2xl font-extrabold">Convite para uma brigada</h1>
      <p className="text-sm font-semibold text-muted">Toque para entrar na equipe. Seu papel é o que a coordenação escolheu no convite.</p>
      <AcceptButton token={token} />
    </main>
  );
}
