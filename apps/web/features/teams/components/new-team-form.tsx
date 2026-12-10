"use client";

import { useActionState } from "react";
import { createTeam } from "../actions";
import type { MunicipalityOption } from "../municipality-options";

/** One municipality from the list (the first, or the one the person came from, is preselected) and the team's name. */
export function NewTeamForm({ title, options, selected, onboarding }: { title: string; options: MunicipalityOption[]; selected?: number; onboarding?: boolean }) {
  const [state, action, pending] = useActionState(createTeam, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      {onboarding && <input type="hidden" name="onboarding" value="1" />}
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1.5 text-[11px] font-extrabold uppercase text-muted">{title}</legend>
        <div role="presentation" className="flex max-h-[264px] flex-col gap-1 overflow-y-auto rounded-xl">
          {options.map(({ municipality: m, note }, i) => (
            <label key={m.id} className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl bg-surface px-3 hover:bg-sand has-checked:bg-[#e7efe3] has-checked:outline-2 has-checked:-outline-offset-2 has-checked:outline-primary">
              <input type="radio" name="municipalityId" value={m.id} required defaultChecked={selected ? m.id === selected : i === 0} className="size-4 shrink-0 accent-primary" />
              <span className="flex min-w-0 flex-col">
                <b className="truncate text-sm">{m.name}</b>
                <span className="text-[11px] font-semibold text-muted">{note}</span>
              </span>
            </label>
          ))}
        </div>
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
