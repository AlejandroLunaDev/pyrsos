import { Suspense } from "react";
import { FirePage } from "@/features/fires/pages/fire-page";
import { Loading } from "@/shared/ui/loading";

export default function MunicipalityFireRoute(props: PageProps<"/municipios/[id]/focos/[fireId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <MunicipalityFire {...props} />
    </Suspense>
  );
}

async function MunicipalityFire({ params }: PageProps<"/municipios/[id]/focos/[fireId]">) {
  const { id, fireId } = await params;
  return <FirePage id={decodeURIComponent(fireId)} backHref={`/municipios/${id}/focos`} />;
}
