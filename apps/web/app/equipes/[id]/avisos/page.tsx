import { Suspense } from "react";
import { AlertsPage } from "@/features/alerts/pages/alerts-page";
import { Loading } from "@/shared/ui/loading";

export default function AlertsRoute({ params }: PageProps<"/equipes/[id]/avisos">) {
  return (
    <Suspense fallback={<Loading />}>
      <Alerts params={params} />
    </Suspense>
  );
}

async function Alerts({ params }: Pick<PageProps<"/equipes/[id]/avisos">, "params">) {
  const { id } = await params;
  return <AlertsPage teamId={id} />;
}
