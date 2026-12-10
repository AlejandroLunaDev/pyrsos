"use client";

// Also where SessionUnavailable lands: the session is still there, the API could not refresh it just now.
export default function MeError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-6">
      <p role="alert">Your account could not load.</p>
      <button type="button" onClick={() => retry()} className="cursor-pointer self-start underline hover:no-underline">
        Try again
      </button>
    </main>
  );
}
