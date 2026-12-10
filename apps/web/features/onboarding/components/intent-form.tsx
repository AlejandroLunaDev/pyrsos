"use client";

import Image from "next/image";
import { useState } from "react";
import { chooseIntent } from "../actions";
import { primaryCta } from "./steps";

const OPTIONS = [
  { value: "coordenador", title: "Coordeno uma brigada", text: "Crio a equipe, convido brigadistas e despacho para os focos.", img: "/brand/truck.png" },
  { value: "brigadista", title: "Sou brigadista", text: "Recebo despachos da coordenação e compartilho minha posição.", img: "/brand/radio.png" },
] as const;

export function IntentForm({ initial }: { initial: "coordenador" | "brigadista" | null }) {
  const [intent, setIntent] = useState<string>(initial ?? "coordenador");
  return (
    <form action={chooseIntent} className="flex flex-col gap-3">
      <input type="hidden" name="intent" value={intent} />
      <div role="radiogroup" aria-label="Como você vai usar" className="flex flex-col gap-2">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={intent === o.value}
            onClick={() => setIntent(o.value)}
            className={`flex cursor-pointer items-center gap-3 rounded-[18px] border-2 bg-surface p-3 text-left ${intent === o.value ? "border-primary" : "border-transparent shadow-[0_2px_0_#eadfcc] hover:bg-sand"}`}
          >
            <Image src={o.img} alt="" width={56} height={28} className="h-auto w-14 shrink-0" />
            <span className="flex flex-1 flex-col">
              <span className="font-display text-base font-extrabold leading-tight">{o.title}</span>
              <span className="text-xs font-semibold text-muted">{o.text}</span>
            </span>
            <span aria-hidden="true" className={`flex size-6 shrink-0 items-center justify-center rounded-full ${intent === o.value ? "bg-primary" : "border-2 border-[#d5ccbd]"}`}>
              {intent === o.value && (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m5 12 5 5 9-10" />
                </svg>
              )}
            </span>
          </button>
        ))}
      </div>
      <p className="text-xs font-semibold text-muted">Isso só escolhe o caminho agora. Dentro de cada equipe, seu papel é o do convite, e dá para mudar no perfil.</p>
      <button type="submit" className={primaryCta}>
        Continuar
      </button>
    </form>
  );
}
