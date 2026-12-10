import { Suspense } from "react";
import { DonePage } from "@/features/onboarding/pages/onboarding-pages";
import { Loading } from "@/shared/ui/loading";

export default function Route({ searchParams }: PageProps<"/bem-vindo/pronto">) {
  return (
    <Suspense fallback={<Loading />}>
      <DonePage searchParams={searchParams} />
    </Suspense>
  );
}
