import { Suspense } from "react";
import { DispatchForm } from "@/features/dispatches/components/dispatch-forms";
import { FirePage } from "@/features/fires/pages/fire-page";
import { getTeam, isCoordinator, teamMembers } from "@/features/teams/repository";
import { Loading } from "@/shared/ui/loading";

export default function TeamFireRoute(props: PageProps<"/equipes/[id]/focos/[fireId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <TeamFire {...props} />
    </Suspense>
  );
}

/** A team's fire: the coordinator can dispatch brigadistas to it from here. */
async function TeamFire({ params }: PageProps<"/equipes/[id]/focos/[fireId]">) {
  const { id, fireId } = await params;
  const team = await getTeam(id);
  const members = isCoordinator(team) ? await teamMembers(team.id) : [];
  const fire = decodeURIComponent(fireId);
  return (
    <FirePage id={fire} backHref={`/equipes/${team.id}/focos`}>
      {isCoordinator(team) && <DispatchForm teamId={team.id} fireId={fire} brigadistas={members.filter((m) => m.roles.includes("brigadista"))} />}
    </FirePage>
  );
}
