import type { Me } from "@repo/contracts";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Entry } from "@/features/auth/components/entry";
import { getSession } from "@/features/auth/session";
import { myOpenDispatches } from "@/features/dispatches/repository";
import { hotMunicipalities } from "@/features/fires/repository";
import { me } from "@/features/profile/repository";
import { myTeams } from "@/features/teams/repository";
import { ApiError, authApi } from "@/shared/api";
import { Loading } from "@/shared/ui/loading";

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <Start />
    </Suspense>
  );
}

/**
 * Signed in: the onboarding until it is done; then an open dispatch of mine, else my team's map, else my home
 * municipality, else where Brazil burns most today. Signed out: the entry screen.
 */
async function Start() {
  const session = await getSession();
  if (!session) return <Entry />;
  // Checked without api(): api() sends a dead session back here, which would loop.
  const alive = await authApi<Me>("/auth/me", session.accessToken).catch((error) => {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null;
    throw error;
  });
  if (!alive) return <Entry />;
  const [user, teams, dispatches] = await Promise.all([me(), myTeams(), myOpenDispatches()]);
  if (!user.onboardedAt) redirect("/bem-vindo");
  const [active] = dispatches.items;
  if (active) redirect(`/equipes/${active.teamId}/despachos/${active.id}`);
  if (teams[0]) redirect(`/equipes/${teams[0].id}`);
  if (user.homeMunicipality) redirect(`/municipios/${user.homeMunicipality.id}`);
  const [hottest] = await hotMunicipalities("24h");
  redirect(hottest ? `/municipios/${hottest.municipality.id}` : "/municipios");
}
