import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getDispatch } from "@/features/dispatches/repository";
import { Loading } from "@/shared/ui/loading";

/** A notification knows only the dispatch: find its team and open it there. */
export default function DispatchLinkRoute({ params }: PageProps<"/despacho/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Open params={params} />
    </Suspense>
  );
}

async function Open({ params }: Pick<PageProps<"/despacho/[id]">, "params">): Promise<null> {
  const dispatch = await getDispatch((await params).id);
  redirect(`/equipes/${dispatch.teamId}/despachos/${dispatch.id}`);
}
