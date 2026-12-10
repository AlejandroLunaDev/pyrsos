import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GuestButton, SignInButton } from "@/features/auth/components/auth-buttons";
import { getSession } from "@/features/auth/session";
import { myTeams } from "@/features/teams/repository";
import { Loading } from "@/shared/ui/loading";
import { Mascot } from "@/shared/ui/mascot";

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <Start />
    </Suspense>
  );
}

/** A member of a team goes straight to its map; anyone else signs in or looks up a municipality. */
async function Start() {
  const session = await getSession();
  const teams = session ? await myTeams() : [];
  if (teams[0]) redirect(`/equipes/${teams[0].id}`);
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
      <Mascot priority={null} size={132} />
      <div>
        <h1 className="font-display text-4xl font-extrabold leading-none">Fogo à Vista</h1>
        <p className="mt-2 font-semibold text-muted">Focos de calor do INPE por prioridade, para a sua brigada decidir para onde ir.</p>
      </div>
      {!session && (
        <div className="flex flex-col gap-2">
          <SignInButton />
          <GuestButton />
        </div>
      )}
      <Link href="/municipios" className="cursor-pointer font-extrabold text-primary underline hover:text-primary-dark">
        Buscar um município
      </Link>
    </main>
  );
}
