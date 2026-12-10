import type { Metadata } from "next";
import { Suspense } from "react";
import { AlertPage } from "@/features/alerts/pages/alert-page";
import { getAlert } from "@/features/alerts/repository";
import { Loading } from "@/shared/ui/loading";

/** The preview WhatsApp shows for the link. */
export async function generateMetadata({ params }: PageProps<"/aviso/[id]">): Promise<Metadata> {
  const alert = await getAlert((await params).id);
  const title = `Aviso: ${alert.summary.alta} focos de alta em ${alert.municipality.name} (${alert.municipality.uf})`;
  return { title, description: `${alert.summary.total} focos em ${alert.period}. Fonte: INPE.`, openGraph: { title, images: ["/icon-512.png"] } };
}

export default function AlertRoute({ params }: PageProps<"/aviso/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Alert params={params} />
    </Suspense>
  );
}

async function Alert({ params }: Pick<PageProps<"/aviso/[id]">, "params">) {
  const { id } = await params;
  return <AlertPage id={id} />;
}
