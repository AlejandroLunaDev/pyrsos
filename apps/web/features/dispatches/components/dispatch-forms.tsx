"use client";

import type { DispatchStatus, TeamMember } from "@repo/contracts";
import { useActionState, useRef } from "react";
import { createDispatch, sendMessage, updateStatus } from "../actions";

const error = (text?: string) => text && <p role="alert" className="text-sm font-bold text-alta">{text}</p>;

/** Coordinators, on a fire: pick the brigadistas and send them. */
export function DispatchForm({ teamId, fireId, brigadistas }: { teamId: string; fireId: string; brigadistas: TeamMember[] }) {
  const [state, action, pending] = useActionState(createDispatch.bind(null, teamId, fireId), undefined);
  return (
    <form id="despachar" action={action} className="flex scroll-mt-4 flex-col gap-2 rounded-[18px] bg-surface p-3.5 shadow-[0_2px_0_#eadfcc]">
      <h2 className="font-display text-lg font-extrabold">Despachar para este foco</h2>
      {brigadistas.length === 0 && <p className="text-sm text-muted">A equipe ainda não tem brigadistas. Convide alguém na aba Equipe.</p>}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="sr-only">Quem vai</legend>
        {brigadistas.map((m) => (
          <label key={m.userId} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl bg-sand px-3 text-sm font-extrabold hover:bg-line">
            <input type="checkbox" name="assignees" value={m.userId} className="size-4 accent-primary" />
            {m.name ?? "Convidado"}
          </label>
        ))}
      </fieldset>
      {error(state?.error)}
      <button type="submit" disabled={pending || brigadistas.length === 0} className="h-11 cursor-pointer rounded-xl bg-primary text-[15px] font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark disabled:opacity-60">
        {pending ? "Enviando…" : "Despachar"}
      </button>
    </form>
  );
}

/** One status change (the assignee's next step, or a coordinator closing it). */
export function StatusButton({ dispatchId, status, label, big }: { dispatchId: string; status: DispatchStatus; label: string; big?: boolean }) {
  const [state, action, pending] = useActionState(updateStatus.bind(null, dispatchId, status), undefined);
  const look = big
    ? "h-12 rounded-2xl bg-primary font-display text-lg text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark"
    : status === "falso_alarme"
      ? "h-10 rounded-xl border-2 border-muted bg-surface text-[13px] hover:bg-sand"
      : "h-10 rounded-xl bg-primary-dark text-[13px] text-white hover:bg-primary";
  return (
    <form action={action} className="flex flex-1 flex-col gap-1">
      <button type="submit" disabled={pending} className={`w-full cursor-pointer font-extrabold disabled:opacity-60 ${look}`}>
        {pending ? "…" : label}
      </button>
      {error(state?.error)}
    </form>
  );
}

/** An instruction to the team (≤ 500 characters). */
export function MessageForm({ dispatchId }: { dispatchId: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: { error?: string } | undefined, data: FormData) => {
    const result = await sendMessage(dispatchId, prev, data);
    if (!result?.error) form.current?.reset();
    return result;
  }, undefined);
  return (
    <form ref={form} action={action} className="flex flex-col gap-1">
      <div className="flex gap-2">
        <label htmlFor="msg" className="sr-only">
          Instrução para a equipe
        </label>
        <input id="msg" name="body" required maxLength={500} placeholder="Enviar instrução…" autoComplete="off" className="h-11 min-w-0 flex-1 rounded-xl border-2 border-[#d5ccbd] bg-surface px-3 text-[15px] font-semibold outline-none focus:border-primary" />
        <button type="submit" aria-label="Enviar" disabled={pending} className="flex size-11 cursor-pointer items-center justify-center rounded-xl bg-primary hover:bg-primary-dark disabled:opacity-60">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
            <path d="M3 20.5 21 12 3 3.5l2.5 7.2L14 12l-8.5 1.3z" />
          </svg>
        </button>
      </div>
      {error(state?.error)}
    </form>
  );
}
