"use client";

import { useActionState } from "react";
import { acceptPastedInvite } from "@/features/teams/actions";

/** "Recebeu um link?": the whole link or just its code. */
export function PasteInvite() {
  const [state, action, pending] = useActionState(acceptPastedInvite, undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      <label htmlFor="link" className="text-[13px] font-extrabold">
        Cole o link ou o código
      </label>
      <input id="link" name="link" required autoComplete="off" placeholder="https://…/convite/…" className="h-11 rounded-xl border-2 border-[#d5ccbd] bg-surface px-3 text-[15px] font-semibold outline-none focus:border-primary" />
      {state?.error && <p role="alert" className="rounded-xl bg-[#f3e6d6] px-3 py-2 text-sm font-bold text-[#7a4513]">{state.error}</p>}
      <button type="submit" disabled={pending} className="h-11 cursor-pointer rounded-xl bg-primary text-sm font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark disabled:opacity-60">
        {pending ? "Entrando…" : "Entrar na equipe"}
      </button>
    </form>
  );
}
