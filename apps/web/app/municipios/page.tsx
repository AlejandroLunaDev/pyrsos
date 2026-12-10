import { Suspense } from "react";
import { SearchPage } from "@/features/fires/pages/search-page";
import { Loading } from "@/shared/ui/loading";

export default function SearchRoute({ searchParams }: PageProps<"/municipios">) {
  return (
    <Suspense fallback={<Loading />}>
      <SearchPage searchParams={searchParams} />
    </Suspense>
  );
}
