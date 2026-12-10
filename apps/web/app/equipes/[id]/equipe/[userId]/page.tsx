import { Suspense } from "react";
import { MemberPage } from "@/features/teams/pages/member-page";
import { Loading } from "@/shared/ui/loading";

export default function MemberRoute({ params }: PageProps<"/equipes/[id]/equipe/[userId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Member params={params} />
    </Suspense>
  );
}

async function Member({ params }: Pick<PageProps<"/equipes/[id]/equipe/[userId]">, "params">) {
  const { id, userId } = await params;
  return <MemberPage teamId={id} userId={userId} />;
}
