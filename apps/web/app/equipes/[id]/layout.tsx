import { Suspense } from "react";
import { NavBar } from "@/features/dispatches/components/nav";

export default function TeamLayout({ children }: LayoutProps<"/equipes/[id]">) {
  return (
    <>
      {children}
      <Suspense>
        <NavBar />
      </Suspense>
    </>
  );
}
