import { Suspense } from "react";
import { ItemsPage } from "@/features/items/pages/items-page";

export default function ItemsRoute({ searchParams }: PageProps<"/items">) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Items</h1>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <ItemsPage searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
