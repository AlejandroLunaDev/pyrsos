/** What every section's error.tsx shows: the error itself is never displayed. */
export function ErrorState({ retry }: { retry: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <p role="alert" className="font-display text-xl font-extrabold">
        Não foi possível carregar agora.
      </p>
      <button type="button" onClick={() => retry()} className="cursor-pointer rounded-2xl bg-primary px-5 py-3 font-extrabold text-white hover:bg-primary-dark">
        Tentar de novo
      </button>
    </main>
  );
}
