import { Suspense } from "react";
import { NewTeamPage } from "@/features/teams/pages/new-team-page";
import { Loading } from "@/shared/ui/loading";

export default function NewTeamRoute({ searchParams }: PageProps<"/equipes/nova">) {
  return (
    <Suspense fallback={<Loading />}>
      <NewTeamPage searchParams={searchParams} />
    </Suspense>
  );
}
