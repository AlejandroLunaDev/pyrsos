import { Suspense } from "react";
import { DispatchPage } from "@/features/dispatches/pages/dispatch-page";
import { Loading } from "@/shared/ui/loading";

export default function DispatchRoute({ params }: PageProps<"/equipes/[id]/despachos/[dispatchId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Dispatch params={params} />
    </Suspense>
  );
}

async function Dispatch({ params }: Pick<PageProps<"/equipes/[id]/despachos/[dispatchId]">, "params">) {
  const { id, dispatchId } = await params;
  return <DispatchPage teamId={id} dispatchId={dispatchId} />;
}
