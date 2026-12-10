"use client";

import type { TeamRole } from "@repo/contracts";
import { useActionState } from "react";
import { removeMember, saveRoles } from "../actions";

const terra = (text?: string) => text && <p role="alert" className="rounded-xl bg-[#f3e6d6] px-3 py-2 text-sm font-bold text-[#7a4513]">{text}</p>;

export function MemberForms({ teamId, userId, roles }: { teamId: string; userId: string; roles: TeamRole[] }) {
  const [state, action, pending] = useActionState(saveRoles.bind(null, teamId, userId), undefined);
  const [removed, remove, removing] = useActionState(removeMember.bind(null, teamId, userId), undefined);
  return (
    <div className="flex flex-col gap-2.5">
      <form action={action} className="flex flex-col gap-2">
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-[13px] font-extrabold">Papéis na equipe (pode ter os dois)</legend>
          {(
            [
              ["coordenador", "Coordenador", "despacha e convida"],
              ["brigadista", "Brigadista", "recebe despachos"],
            ] as const
          ).map(([value, label, hint]) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl bg-sand px-3 text-sm font-extrabold hover:bg-line">
              <input type="checkbox" name="roles" value={value} defaultChecked={roles.includes(value)} className="size-4 accent-primary" />
              {label}
              <span className="text-xs font-semibold text-muted">{hint}</span>
            </label>
          ))}
        </fieldset>
        {terra(state?.error)}
        {state?.ok && <p role="status" className="text-sm font-bold text-primary">{state.ok}</p>}
        <button type="submit" disabled={pending} className="h-12 cursor-pointer rounded-2xl bg-primary text-[15px] font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark disabled:opacity-60">
          Salvar papéis
        </button>
      </form>
      <form action={remove} className="flex flex-col gap-1.5">
        {terra(removed?.error)}
        <button type="submit" disabled={removing} className="h-11 cursor-pointer rounded-xl border-2 border-[#d5ccbd] bg-surface text-sm font-extrabold text-[#7a4513] hover:bg-sand disabled:opacity-60">
          Remover da equipe
        </button>
      </form>
    </div>
  );
}
