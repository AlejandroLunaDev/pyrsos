import { Suspense } from "react";
import { MapPage } from "@/features/fires/pages/map-page";
import { mapQuery } from "@/features/fires/schema";
import { teamLocations } from "@/features/dispatches/repository";
import { ago } from "@/features/dispatches/status";
import { getTeam, isCoordinator } from "@/features/teams/repository";
import { Loading } from "@/shared/ui/loading";

export default function TeamMapRoute(props: PageProps<"/equipes/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <TeamMap {...props} />
    </Suspense>
  );
}

async function TeamMap({ params, searchParams }: PageProps<"/equipes/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const team = await getTeam(id);
  const locations = isCoordinator(team) ? await teamLocations(team.id) : [];
  const members = locations.map((l) => ({ id: l.userId, lat: l.lat, lon: l.lon, label: `${l.name ?? "Convidado"} · visto ${ago(l.updatedAt)}` }));
  return <MapPage municipality={team.municipality} team={team} query={mapQuery.parse(query)} basePath={`/equipes/${team.id}`} members={members} />;
}
