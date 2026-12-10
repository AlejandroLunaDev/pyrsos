import { Suspense } from "react";
import { TeamStepPage } from "@/features/onboarding/pages/onboarding-pages";
import { Loading } from "@/shared/ui/loading";

export default function Route({ searchParams }: PageProps<"/bem-vindo/equipe">) {
  return (
    <Suspense fallback={<Loading />}>
      <TeamStepPage searchParams={searchParams} />
    </Suspense>
  );
}
