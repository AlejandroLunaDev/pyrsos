import { Suspense } from "react";
import { HomeMunicipalityPage } from "@/features/profile/pages/home-municipality-page";
import { Loading } from "@/shared/ui/loading";

export default function HomeMunicipalityRoute({ searchParams }: PageProps<"/me/municipio">) {
  return (
    <Suspense fallback={<Loading />}>
      <HomeMunicipalityPage searchParams={searchParams} />
    </Suspense>
  );
}
