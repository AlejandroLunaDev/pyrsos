import { Suspense } from "react";
import { IntentPage } from "@/features/onboarding/pages/onboarding-pages";
import { Loading } from "@/shared/ui/loading";

export default function Route() {
  return (
    <Suspense fallback={<Loading />}>
      <IntentPage />
    </Suspense>
  );
}
