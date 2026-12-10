import { Suspense } from "react";
import { ListPage } from "@/features/fires/pages/list-page";
import { listQuery } from "@/features/fires/schema";
import { getTeam } from "@/features/teams/repository";
import { Loading } from "@/shared/ui/loading";

export default function TeamFiresRoute(props: PageProps<"/equipes/[id]/focos">) {
  return (
    <Suspense fallback={<Loading />}>
      <TeamFires {...props} />
    </Suspense>
  );
}

async function TeamFires({ params, searchParams }: PageProps<"/equipes/[id]/focos">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const team = await getTeam(id);
  return <ListPage municipality={team.municipality} query={listQuery.parse(query)} basePath={`/equipes/${team.id}`} />;
}
