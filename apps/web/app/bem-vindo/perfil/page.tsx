import { Suspense } from "react";
import { ProfileStepPage } from "@/features/onboarding/pages/onboarding-pages";
import { Loading } from "@/shared/ui/loading";

export default function Route({ searchParams }: PageProps<"/bem-vindo/perfil">) {
  return (
    <Suspense fallback={<Loading />}>
      <ProfileStepPage searchParams={searchParams} />
    </Suspense>
  );
}
