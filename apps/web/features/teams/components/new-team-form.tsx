"use client";

import type { Municipality } from "@repo/contracts";
import { useActionState } from "react";
import { createTeam } from "../actions";

/** Name plus one municipality from the search results (or the one the person came from). */
export function NewTeamForm({ options, selected, onboarding }: { options: Municipality[]; selected?: number; onboarding?: boolean }) {
  const [state, action, pending] = useActionState(createTeam, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      {onboarding && <input type="hidden" name="onboarding" value="1" />}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-[13px] font-extrabold">Município da equipe</legend>
        {options.length === 0 && <p className="text-sm text-muted">Busque o município acima.</p>}
        {options.map((m) => (
          <label key={m.id} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl bg-surface px-3 text-sm font-extrabold hover:bg-sand has-checked:outline-2 has-checked:outline-primary">
            <input type="radio" name="municipalityId" value={m.id} defaultChecked={m.id === selected || options.length === 1} className="size-4 accent-primary" />
            {m.name} · {m.uf}
          </label>
        ))}
      </fieldset>
      <label htmlFor="team-name" className="text-[13px] font-extrabold">
        Nome da equipe
      </label>
      <input id="team-name" name="name" required maxLength={80} placeholder="Ex.: Brigada Guaporé" className="h-11 rounded-xl border-2 border-[#d5ccbd] bg-surface px-3 text-[15px] font-semibold outline-none focus:border-primary" />
      {state?.error && <p role="alert" className="text-sm font-bold text-alta">{state.error}</p>}
      <button type="submit" disabled={pending || options.length === 0} className="h-11 cursor-pointer rounded-xl bg-primary text-[15px] font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark disabled:opacity-60">
        {pending ? "Criando…" : "Criar equipe"}
      </button>
    </form>
  );
}
