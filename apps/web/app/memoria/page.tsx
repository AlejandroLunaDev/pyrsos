import { Suspense } from "react";
import { MemoryPage } from "@/features/assistant/pages/memory-page";
import { Loading } from "@/shared/ui/loading";

export default function MemoryRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <MemoryPage />
    </Suspense>
  );
}
