import { Suspense } from "react";
import { DispatchesPage } from "@/features/dispatches/pages/dispatches-page";
import { Loading } from "@/shared/ui/loading";

export default function DispatchesRoute({ params }: PageProps<"/equipes/[id]/despachos">) {
  return (
    <Suspense fallback={<Loading />}>
      <Dispatches params={params} />
    </Suspense>
  );
}

async function Dispatches({ params }: Pick<PageProps<"/equipes/[id]/despachos">, "params">) {
  const { id } = await params;
  return <DispatchesPage teamId={id} />;
}
