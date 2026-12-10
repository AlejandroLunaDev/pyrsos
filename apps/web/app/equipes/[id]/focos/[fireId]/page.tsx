import { Suspense } from "react";
import { FirePage } from "@/features/fires/pages/fire-page";
import { Loading } from "@/shared/ui/loading";

export default function TeamFireRoute(props: PageProps<"/equipes/[id]/focos/[fireId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <TeamFire {...props} />
    </Suspense>
  );
}

async function TeamFire({ params }: PageProps<"/equipes/[id]/focos/[fireId]">) {
  const { id, fireId } = await params;
  return <FirePage id={decodeURIComponent(fireId)} backHref={`/equipes/${id}/focos`} />;
}
