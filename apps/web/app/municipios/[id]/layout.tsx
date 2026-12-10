import { Suspense } from "react";
import { NavBar } from "@/features/dispatches/components/nav";

export default function MunicipalityLayout({ children }: LayoutProps<"/municipios/[id]">) {
  return (
    <>
      {children}
      <Suspense>
        <NavBar />
      </Suspense>
    </>
  );
}
