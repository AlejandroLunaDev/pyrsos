import { Suspense } from "react";
import { TabBar } from "@/shared/ui/tab-bar";

export default function TeamLayout({ children }: LayoutProps<"/equipes/[id]">) {
  return (
    <>
      {children}
      <Suspense>
        <TabBar />
      </Suspense>
    </>
  );
}
