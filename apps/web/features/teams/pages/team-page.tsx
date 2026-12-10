import type { Invite, TeamRole } from "@repo/contracts";
import Link from "next/link";
import { me } from "@/features/profile/repository";
import { Avatar } from "@/shared/ui/avatar";
import { deleteInvite } from "../actions";
import { InviteForms } from "../components/invite-forms";
import { getTeam, isCoordinator, teamInvites, teamMembers } from "../repository";

const ROLE = { coordenador: "Coordenador", brigadista: "Brigadista" } as const;
const card = "flex flex-col gap-1 rounded-[18px] bg-surface p-3.5 shadow-[0_2px_0_#eadfcc]";

export function RoleChip({ role }: { role: TeamRole }) {
  return <span className={`rounded-md px-1.5 py-px text-[10px] font-extrabold ${role === "coordenador" ? "bg-primary text-white" : "bg-sand"}`}>{ROLE[role]}</span>;
}

/** The team tab: members, pre-registered emails and active links; coordinators invite and manage. */
export async function TeamPage({ id }: { id: string }) {
  const [team, user] = await Promise.all([getTeam(id), me()]);
  const coordinator = isCoordinator(team);
  const [members, invites] = await Promise.all([teamMembers(team.id), coordinator ? teamInvites(team.id) : Promise.resolve([] as Invite[])]);
  const emails = invites.filter((i) => i.kind === "email");
  const links = invites.filter((i) => i.kind === "link");
  return (
    <main className="flex flex-1 flex-col gap-3 p-4 pb-20">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-extrabold">{team.name}</h1>
          <p className="text-xs font-semibold text-muted">
            {team.municipality.name} · {team.municipality.uf}
          </p>
        </div>
        <Link href="/equipes" className="shrink-0 cursor-pointer rounded-xl border-2 border-primary px-2.5 py-1.5 text-xs font-extrabold text-primary-dark hover:bg-sand">
          Trocar equipe
        </Link>
      </div>

      <div className="flex gap-2">
        {coordinator && (
          <a href="#convidar" className="flex h-10 flex-1 cursor-pointer items-center justify-center rounded-xl bg-primary text-sm font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark">
            + Convidar
          </a>
        )}
        <Link href={`/equipes/${team.id}/avisos`} className="flex h-10 flex-1 cursor-pointer items-center justify-center rounded-xl border-2 border-primary bg-surface text-sm font-extrabold text-primary-dark hover:bg-sand">
          Avisos enviados
        </Link>
      </div>

      <section aria-labelledby="members-title" className={card}>
        <h2 id="members-title" className="font-display text-lg font-extrabold">
          Membros ({members.length})
        </h2>
        <ul className="flex flex-col divide-y divide-line">
          {members.map((m) => {
            const row = (
              <>
                <Avatar person={m} size={38} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-extrabold">
                    {m.name ?? "Convidado"}
                    {m.userId === user.id && <span className="font-semibold text-muted"> (você)</span>}
                  </span>
                  {(m.email || !m.name) && <span className="truncate text-[11px] font-semibold text-muted">{m.email ?? "entrou por link"}</span>}
                  <span className="flex gap-1">
                    {m.roles.map((r) => (
                      <RoleChip key={r} role={r} />
                    ))}
                  </span>
                </span>
              </>
            );
            return (
              <li key={m.userId}>
                {coordinator ? (
                  <Link href={`/equipes/${team.id}/equipe/${m.userId}`} className="-mx-1.5 flex cursor-pointer items-center gap-2.5 rounded-xl px-1.5 py-2 hover:bg-sand">
                    {row}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B6257" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                  </Link>
                ) : (
                  <div className="flex items-center gap-2.5 py-2">{row}</div>
                )}
              </li>
            );
          })}
        </ul>
        {coordinator && emails.length > 0 && (
          <>
            <h3 className="mt-2 text-[11px] font-extrabold text-muted">PRÉ-CADASTRADOS ({emails.length})</h3>
            {emails.map((i) => (
              <form key={i.id} action={deleteInvite.bind(null, team.id, i.id)} className="flex items-center gap-2.5 py-1.5">
                <span aria-hidden="true" className="flex size-[38px] shrink-0 items-center justify-center rounded-full border-2 border-dashed border-terra text-sm font-extrabold text-terra">
                  @
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-extrabold">{i.email}</span>
                  <span className="text-[11px] font-semibold text-muted">{expiry(i.expiresAt, "Aguarda 1º acesso · ")}</span>
                  <span className="flex">
                    <RoleChip role={i.role} />
                  </span>
                </span>
                <button type="submit" aria-label={`Cancelar pré-cadastro de ${i.email}`} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-extrabold text-[#7a4513] hover:bg-sand">
                  Cancelar
                </button>
              </form>
            ))}
            <span className="text-[11px] font-semibold text-muted">Entram sozinhos na equipe no primeiro login com esse Google.</span>
          </>
        )}
      </section>

      {coordinator && links.length > 0 && (
        <section aria-labelledby="links-title" className={card}>
          <h2 id="links-title" className="text-[11px] font-extrabold text-muted">
            LINKS ATIVOS
          </h2>
          {links.map((i) => (
            <form key={i.id} action={deleteInvite.bind(null, team.id, i.id)} className="flex items-center gap-2 py-1 text-sm font-bold">
              <span className="min-w-0 flex-1 truncate">
                Link de {ROLE[i.role].toLowerCase()} · {i.uses} {i.uses === 1 ? "uso" : "usos"}
              </span>
              <span className="text-[11px] font-semibold text-muted">{expiry(i.expiresAt)}</span>
              <button type="submit" aria-label="Cancelar link" className="cursor-pointer rounded-lg px-2 py-1 text-xs font-extrabold text-[#7a4513] hover:bg-sand">
                Cancelar
              </button>
            </form>
          ))}
        </section>
      )}

      {coordinator && (
        <div id="convidar" className="scroll-mt-4">
          <InviteForms teamId={team.id} teamName={team.name} />
        </div>
      )}
    </main>
  );
}

/** "expira em 12 d", or "Expirada" (the API deletes expired invites every hour). */
function expiry(iso: string, prefix = "") {
  const days = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
  return days <= 0 ? "Expirada" : `${prefix}expira em ${days} d`;
}
