"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * On demand only (a tap, not page data): Mapbox Directions from my position to the fire. Directions snaps to the
 * nearest road and many fires are off-road, so it is labeled an estimate to that road.
 */
export function TravelTime({ from, to }: { from: string; to: { lat: number; lon: number } }) {
  const [minutes, setMinutes] = useState<number | null | "loading" | "error">(null);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return null;

  async function estimate() {
    setMinutes("loading");
    const [lat, lon] = from.split(",");
    const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${lon},${lat};${to.lon},${to.lat}?overview=false&access_token=${token}`;
    try {
      const response = await fetch(url);
      const body = (await response.json()) as { routes?: { duration: number }[] };
      const seconds = body.routes?.[0]?.duration;
      setMinutes(typeof seconds === "number" ? Math.round(seconds / 60) : "error");
    } catch {
      setMinutes("error");
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-[18px] bg-surface px-3.5 py-3 shadow-[0_2px_0_#eadfcc]">
      <Image src="/brand/truck.png" alt="" width={56} height={27} />
      {typeof minutes === "number" ? (
        <div className="flex flex-col">
          <span className="font-display text-[22px] font-extrabold leading-tight">≈ {minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`}</span>
          <span className="text-xs font-bold text-muted">estimado até a estrada mais próxima</span>
        </div>
      ) : (
        <button type="button" onClick={estimate} disabled={minutes === "loading"} className="cursor-pointer text-left font-extrabold text-primary hover:text-primary-dark disabled:opacity-60">
          {minutes === "loading" ? "Calculando…" : minutes === "error" ? "Sem rota até aqui. Tentar de novo" : "Calcular tempo de viagem"}
        </button>
      )}
    </div>
  );
}
