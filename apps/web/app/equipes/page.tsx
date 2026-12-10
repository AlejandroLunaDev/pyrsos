import { Suspense } from "react";
import { TeamsPage } from "@/features/teams/pages/teams-page";
import { Loading } from "@/shared/ui/loading";

export default function TeamsRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <TeamsPage />
    </Suspense>
  );
}
