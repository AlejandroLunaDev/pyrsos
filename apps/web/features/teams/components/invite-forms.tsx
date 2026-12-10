"use client";

import { useActionState, useState, useTransition } from "react";
import { createEmailInvite, createLinkInvite } from "../actions";
import { ROLES } from "../schema";

const ROLE_LABEL = { brigadista: "Brigadista", coordenador: "Coordenador" } as const;

/** Role picker, a one-time invite link to share, and an email pre-registration. Onboarding invites brigadistas only. */
export function InviteForms({ teamId, teamName, pickRole = true }: { teamId: string; teamName: string; pickRole?: boolean }) {
  const [role, setRole] = useState<(typeof ROLES)[number]>("brigadista");
  const [link, setLink] = useState<{ url?: string; error?: string }>({});
  const [copied, setCopied] = useState(false);
  const [creating, startCreating] = useTransition();
  const [emailState, emailAction, sending] = useActionState(createEmailInvite.bind(null, teamId), undefined);
  const share = link.url && `https://wa.me/?text=${encodeURIComponent(`Entre na ${teamName} no Fogo à Vista: ${link.url}`)}`;

  return (
    <section aria-labelledby="invite-title" className="flex flex-col gap-3 rounded-[18px] bg-surface p-3.5 shadow-[0_2px_0_#eadfcc]">
      <h2 id="invite-title" className="font-display text-lg font-extrabold">
        Convidar para {teamName}
      </h2>
      {pickRole && <div role="group" aria-label="Papel" className="flex gap-1.5">
        {ROLES.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={role === r}
            onClick={() => {
              setRole(r);
              setLink({});
            }}
            className={`h-10 flex-1 cursor-pointer rounded-xl border-2 text-sm font-extrabold ${role === r ? "border-primary bg-primary text-white" : "border-[#d5ccbd] bg-surface hover:bg-sand"}`}
          >
            {ROLE_LABEL[r]}
          </button>
        ))}
      </div>}

      <div className="flex flex-col gap-2 rounded-[14px] bg-sand p-3">
        <span className="text-xs font-extrabold text-muted">LINK DE CONVITE · vale 14 dias</span>
        {link.url ? (
          <>
            <span className="break-all text-xs font-bold">{link.url}</span>
            <div className="flex gap-2">
              <a href={share} target="_blank" rel="noreferrer" className="flex h-11 flex-[2] cursor-pointer items-center justify-center rounded-xl bg-primary text-sm font-extrabold text-white hover:bg-primary-dark">
                Compartilhar no WhatsApp
              </a>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(link.url!);
                  setCopied(true);
                }}
                className="h-11 flex-1 cursor-pointer rounded-xl border-2 border-primary bg-surface text-sm font-extrabold text-primary-dark hover:bg-bg"
              >
                {copied ? "Copiado" : "Copiar"}
              </button>
            </div>
            <span className="text-xs font-semibold text-muted">Este link aparece só agora: copie ou compartilhe antes de sair.</span>
          </>
        ) : (
          <button
            type="button"
            disabled={creating}
            onClick={() => startCreating(async () => setLink(await createLinkInvite(teamId, role)))}
            className="h-11 cursor-pointer rounded-xl bg-primary text-sm font-extrabold text-white hover:bg-primary-dark disabled:opacity-60"
          >
            {creating ? "Gerando…" : `Gerar link para ${ROLE_LABEL[role].toLowerCase()}`}
          </button>
        )}
        {link.error && <p role="alert" className="text-sm font-bold text-alta">{link.error}</p>}
      </div>

      <form action={emailAction} className="flex flex-col gap-1.5">
        <input type="hidden" name="role" value={role} />
        <label htmlFor="invite-email" className="text-[13px] font-extrabold">
          Ou pré-cadastre um e-mail Google
        </label>
        <div className="flex gap-2">
          <input id="invite-email" name="email" type="email" required placeholder="nome@gmail.com" className="h-11 min-w-0 flex-1 rounded-xl border-2 border-[#d5ccbd] bg-surface px-3 text-[15px] font-semibold outline-none focus:border-primary" />
          <button type="submit" disabled={sending} className="h-11 cursor-pointer rounded-xl bg-primary-dark px-3.5 text-sm font-extrabold text-white hover:bg-primary disabled:opacity-60">
            Adicionar
          </button>
        </div>
        <span className="text-xs font-semibold text-muted">Não enviamos e-mail: a pessoa entra sozinha quando fizer login com esse Google.</span>
        {emailState?.error && <p role="alert" className="text-sm font-bold text-alta">{emailState.error}</p>}
        {emailState?.ok && <p role="status" className="text-sm font-bold text-primary">{emailState.ok}</p>}
      </form>
    </section>
  );
}
