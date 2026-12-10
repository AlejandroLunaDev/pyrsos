"use client";

import type { Base } from "@repo/contracts";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createAlert } from "../actions";

const PERIODS = ["24h", "48h", "7d"] as const;

/** Distances from one of my bases (or none), a period, and WhatsApp opens with the message and the link. */
export function NewAlert({ teamId, bases }: { teamId: string; bases: Base[] }) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>("24h");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form
      action={(form) =>
        start(async () => {
          const result = await createAlert(teamId, form);
          setError(result.error);
          if (result.share) {
            // Opened after an await, so a browser may block the new tab: then go there in this one.
            if (!window.open(result.share, "_blank", "noopener")) window.location.href = result.share;
            router.refresh();
          }
        })
      }
      className="flex flex-col gap-2.5 rounded-[18px] bg-surface p-3.5 shadow-[0_2px_0_#eadfcc]"
    >
      <h2 className="font-display text-lg font-extrabold">Novo aviso</h2>
      <label htmlFor="bs" className="text-[13px] font-extrabold">
        Distâncias a partir de
      </label>
      <select id="bs" name="baseId" className="h-11 cursor-pointer rounded-xl border-2 border-[#d5ccbd] bg-surface px-3 text-[15px] font-semibold outline-none focus:border-primary">
        <option value="">Sem base (coordenadas)</option>
        {bases.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
      <input type="hidden" name="period" value={period} />
      <div role="group" aria-label="Período" className="flex gap-1.5">
        {PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={period === p}
            onClick={() => setPeriod(p)}
            className={`h-9 flex-1 cursor-pointer rounded-xl border-2 text-sm font-extrabold ${period === p ? "border-primary bg-primary text-white" : "border-[#d5ccbd] bg-surface hover:bg-sand"}`}
          >
            {p}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="rounded-xl bg-[#f3e6d6] px-3 py-2 text-sm font-bold text-[#7a4513]">{error}</p>}
      <button type="submit" disabled={pending} className="h-12 cursor-pointer rounded-2xl bg-primary text-[15px] font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark disabled:opacity-60">
        {pending ? "Gerando…" : "Gerar aviso e compartilhar"}
      </button>
      {bases.length === 0 && <p className="text-[11px] font-semibold text-muted">Cadastre uma base no Perfil para o aviso dizer “a 34 km da base”.</p>}
    </form>
  );
}
