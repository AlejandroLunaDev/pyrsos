import { Suspense } from "react";
import { AcceptPage } from "@/features/teams/pages/accept-page";
import { Loading } from "@/shared/ui/loading";

export default function InviteRoute({ params }: PageProps<"/convite/[token]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Invite params={params} />
    </Suspense>
  );
}

async function Invite({ params }: Pick<PageProps<"/convite/[token]">, "params">) {
  const { token } = await params;
  return <AcceptPage token={token} />;
}
