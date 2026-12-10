import { Suspense } from "react";
import { TabBar } from "@/shared/ui/tab-bar";

export default function MunicipalityLayout({ children }: LayoutProps<"/municipios/[id]">) {
  return (
    <>
      {children}
      <Suspense>
        <TabBar />
      </Suspense>
    </>
  );
}
