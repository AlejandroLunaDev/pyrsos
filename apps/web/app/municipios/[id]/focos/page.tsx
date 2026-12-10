import { Suspense } from "react";
import { ListPage } from "@/features/fires/pages/list-page";
import { getMunicipality } from "@/features/fires/repository";
import { listQuery } from "@/features/fires/schema";
import { Loading } from "@/shared/ui/loading";

export default function MunicipalityFiresRoute(props: PageProps<"/municipios/[id]/focos">) {
  return (
    <Suspense fallback={<Loading />}>
      <MunicipalityFires {...props} />
    </Suspense>
  );
}

async function MunicipalityFires({ params, searchParams }: PageProps<"/municipios/[id]/focos">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const municipality = await getMunicipality(Number(id));
  return <ListPage municipality={municipality} query={listQuery.parse(query)} basePath={`/municipios/${municipality.id}`} />;
}
