"use client";

export default function ItemsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-6">
      <p role="alert">The list could not load.</p>
      <button type="button" onClick={() => retry()} className="cursor-pointer self-start underline hover:no-underline">
        Try again
      </button>
    </main>
  );
}
