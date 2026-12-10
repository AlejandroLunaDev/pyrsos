"use client";

import { useActionState } from "react";
import { acceptInvite } from "../actions";

export function AcceptButton({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptInvite.bind(null, token), undefined);
  return (
    <form action={action} className="flex w-full flex-col gap-2">
      <button type="submit" disabled={pending} className="h-12 cursor-pointer rounded-2xl bg-primary font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark disabled:opacity-60">
        {pending ? "Entrando…" : "Entrar na equipe"}
      </button>
      {state?.error && <p role="alert" className="text-sm font-bold text-alta">{state.error}</p>}
    </form>
  );
}
