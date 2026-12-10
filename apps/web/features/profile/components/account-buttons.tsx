"use client";

import { useActionState, useState } from "react";
import { addBase, deleteAccount, leaveTeam } from "../actions";
import { input } from "./profile-form";

const terra = (text?: string) => text && <p role="alert" className="rounded-xl bg-[#f3e6d6] px-3 py-2 text-sm font-bold text-[#7a4513]">{text}</p>;

export function LeaveTeamButton({ teamId, userId }: { teamId: string; userId: string }) {
  const [state, action, pending] = useActionState(leaveTeam.bind(null, teamId, userId), undefined);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <button type="submit" disabled={pending} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-extrabold text-[#7a4513] hover:bg-sand disabled:opacity-60">
        Sair
      </button>
      {terra(state?.error)}
    </form>
  );
}

/** Two taps: the first asks, the second deletes. */
export function DeleteAccountButton() {
  const [armed, setArmed] = useState(false);
  const [state, action, pending] = useActionState(deleteAccount, undefined);
  return (
    <form action={action} className="flex flex-col gap-1.5">
      {armed ? (
        <button type="submit" disabled={pending} className="h-11 cursor-pointer rounded-xl bg-[#7a4513] text-sm font-extrabold text-white hover:bg-terra disabled:opacity-60">
          {pending ? "Excluindo…" : "Confirmar: excluir tudo"}
        </button>
      ) : (
        <button type="button" onClick={() => setArmed(true)} className="h-11 cursor-pointer rounded-xl border-2 border-[#d5ccbd] bg-surface text-sm font-extrabold text-[#7a4513] hover:bg-sand">
          Excluir minha conta
        </button>
      )}
      {terra(state?.error)}
    </form>
  );
}

/** A base at my current position (shortcut: no map picker; pick on the map if people need bases away from where they stand). */
export function NewBaseForm() {
  const [state, action, pending] = useActionState(addBase, undefined);
  const [at, setAt] = useState<{ lat: string; lon: string } | null>(null);
  const [locating, setLocating] = useState(false);
  return (
    <form action={action} className="flex flex-col gap-1.5">
      <label htmlFor="base-name" className="text-[13px] font-extrabold">
        Nova base
      </label>
      <input id="base-name" name="name" required maxLength={60} placeholder="Ex.: Quartel central" className={input} />
      <input type="hidden" name="lat" value={at?.lat ?? ""} />
      <input type="hidden" name="lon" value={at?.lon ?? ""} />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setLocating(true);
            navigator.geolocation?.getCurrentPosition(
              ({ coords }) => {
                setAt({ lat: coords.latitude.toFixed(5), lon: coords.longitude.toFixed(5) });
                setLocating(false);
              },
              () => setLocating(false),
              { enableHighAccuracy: true, timeout: 10_000 },
            );
          }}
          className="h-10 flex-1 cursor-pointer rounded-xl border-2 border-primary bg-surface text-[13px] font-extrabold text-primary-dark hover:bg-sand"
        >
          {locating ? "Localizando…" : at ? "Posição marcada ✓" : "Usar minha posição"}
        </button>
        <button type="submit" disabled={pending} className="h-10 cursor-pointer rounded-xl bg-primary px-4 text-[13px] font-extrabold text-white hover:bg-primary-dark disabled:opacity-60">
          Salvar
        </button>
      </div>
      {terra(state?.error)}
      {state?.ok && <p role="status" className="text-sm font-bold text-primary">{state.ok}</p>}
    </form>
  );
}
