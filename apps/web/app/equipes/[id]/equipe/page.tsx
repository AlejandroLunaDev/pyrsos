import { Suspense } from "react";
import { TeamPage } from "@/features/teams/pages/team-page";
import { Loading } from "@/shared/ui/loading";

export default function TeamRoute({ params }: PageProps<"/equipes/[id]/equipe">) {
  return (
    <Suspense fallback={<Loading />}>
      <Team params={params} />
    </Suspense>
  );
}

async function Team({ params }: Pick<PageProps<"/equipes/[id]/equipe">, "params">) {
  const { id } = await params;
  return <TeamPage id={id} />;
}
