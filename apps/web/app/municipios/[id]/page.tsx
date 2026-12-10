import { Suspense } from "react";
import { MapPage } from "@/features/fires/pages/map-page";
import { getMunicipality } from "@/features/fires/repository";
import { mapQuery } from "@/features/fires/schema";
import { Loading } from "@/shared/ui/loading";

export default function MunicipalityRoute(props: PageProps<"/municipios/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <MunicipalityMap {...props} />
    </Suspense>
  );
}

async function MunicipalityMap({ params, searchParams }: PageProps<"/municipios/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const municipality = await getMunicipality(Number(id));
  return <MapPage municipality={municipality} query={mapQuery.parse(query)} basePath={`/municipios/${municipality.id}`} />;
}
