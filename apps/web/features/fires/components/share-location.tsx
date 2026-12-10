"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Asks for the phone's position once and keeps it, rounded to ~1 km, in a cookie for an hour: the server then asks the
 * API for distances. Live location first; a brigade base comes later as the fallback.
 */
export function ShareLocation() {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "asking" | "denied">("idle");

  function share() {
    if (!navigator.geolocation) return setState("denied");
    setState("asking");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        document.cookie = `near=${coords.latitude.toFixed(2)},${coords.longitude.toFixed(2)}; path=/; max-age=3600; samesite=lax`;
        router.refresh();
      },
      () => setState("denied"),
      { timeout: 10_000 },
    );
  }

  if (state === "denied") {
    return <p className="text-[13px] font-semibold text-muted">Sem localização: ative a permissão do navegador para ver distâncias.</p>;
  }
  return (
    <button type="button" onClick={share} disabled={state === "asking"} className="cursor-pointer self-start rounded-xl border-2 border-primary bg-surface px-3 py-1.5 text-[13px] font-extrabold text-primary-dark hover:bg-sand disabled:opacity-60">
      {state === "asking" ? "Localizando…" : "Usar minha localização"}
    </button>
  );
}
