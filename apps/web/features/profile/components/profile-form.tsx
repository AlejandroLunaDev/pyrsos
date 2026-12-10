"use client";

import type { Me } from "@repo/contracts";
import { useActionState, useState } from "react";
import { saveProfile } from "../actions";
import { AvatarPicker } from "./avatar-picker";

export const input = "h-11 rounded-xl border-2 border-[#d5ccbd] bg-surface px-3 text-[15px] font-semibold outline-none focus:border-primary";
export const primaryButton = "h-12 cursor-pointer rounded-2xl bg-primary text-[15px] font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark disabled:opacity-60";

/** Name, avatar, phone and how I use the app. */
export function ProfileForm({ me }: { me: Me }) {
  const [state, action, pending] = useActionState(saveProfile, undefined);
  const [intent, setIntent] = useState(me.intent ?? "");
  return (
    <form action={action} className="flex flex-col gap-2.5">
      <label htmlFor="pn" className="text-[13px] font-extrabold">
        Nome que a equipe vê
      </label>
      <input id="pn" name="name" required maxLength={60} defaultValue={me.name ?? ""} className={input} />
      <AvatarPicker value={me.avatar} pictureUrl={me.pictureUrl} name={me.name} />
      <label htmlFor="pt" className="text-[13px] font-extrabold">
        Telefone (opcional)
      </label>
      <input id="pt" name="phone" type="tel" inputMode="tel" maxLength={30} defaultValue={me.phone ?? ""} placeholder="+55 66 99999-0000" className={input} />
      <span className="-mt-1 text-[11px] font-semibold text-muted">Só os coordenadores das suas equipes veem, para te ligar num despacho.</span>
      <span id="uso" className="text-[13px] font-extrabold">
        Como você usa
      </span>
      <input type="hidden" name="intent" value={intent} />
      <div role="radiogroup" aria-labelledby="uso" className="flex gap-1.5">
        {(
          [
            ["coordenador", "Coordeno"],
            ["brigadista", "Sou brigadista"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={intent === value}
            onClick={() => setIntent(value)}
            className={`h-10 flex-1 cursor-pointer rounded-xl border-2 text-sm font-extrabold ${intent === value ? "border-primary bg-primary text-white" : "border-[#d5ccbd] bg-surface hover:bg-sand"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {state?.error && <p role="alert" className="rounded-xl bg-[#f3e6d6] px-3 py-2 text-sm font-bold text-[#7a4513]">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm font-bold text-primary">{state.ok}</p>}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
