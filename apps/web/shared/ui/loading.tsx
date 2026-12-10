/** A section's Suspense fallback. */
export function Loading({ label = "Carregando…" }: { label?: string }) {
  return (
    <p role="status" className="flex flex-1 items-center justify-center p-8 text-muted">
      {label}
    </p>
  );
}
