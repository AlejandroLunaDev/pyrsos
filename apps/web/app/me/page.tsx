import { Suspense } from "react";
import { MePage } from "@/features/auth/pages/me-page";

export default function MeRoute({ searchParams }: PageProps<"/me">) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Your account</h1>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <MePage searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
