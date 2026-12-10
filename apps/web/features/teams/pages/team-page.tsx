import type { Invite } from "@repo/contracts";
import Link from "next/link";
import { deleteInvite } from "../actions";
import { InviteForms } from "../components/invite-forms";
import { getTeam, isCoordinator, teamInvites, teamMembers } from "../repository";

/** The team tab: its members and, for coordinators, the invitations. */
export async function TeamPage({ id }: { id: string }) {
  const team = await getTeam(id);
  const coordinator = isCoordinator(team);
  const [members, invites] = await Promise.all([teamMembers(team.id), coordinator ? teamInvites(team.id) : Promise.resolve([] as Invite[])]);
  return (
    <main className="flex flex-1 flex-col gap-3 p-4 pb-20">
      <div className="flex items-center justify-between gap-2">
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

      <section aria-labelledby="members-title" className="flex flex-col gap-1.5 rounded-[18px] bg-surface p-3.5 shadow-[0_2px_0_#eadfcc]">
        <h2 id="members-title" className="font-display text-lg font-extrabold">
          Membros ({members.length})
        </h2>
        <ul className="flex flex-col divide-y divide-line">
          {members.map((m) => (
            <li key={m.userId} className="flex items-center gap-2 py-2 text-sm">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-extrabold">{m.name ?? "Convidado"}</span>
                {m.email && <span className="truncate text-xs text-muted">{m.email}</span>}
              </span>
              <span className="text-xs font-bold text-muted">{m.roles.map((r) => (r === "coordenador" ? "Coordenador" : "Brigadista")).join(" · ")}</span>
            </li>
          ))}
        </ul>
      </section>

      {coordinator && <InviteForms teamId={team.id} teamName={team.name} />}

      {coordinator && invites.length > 0 && (
        <section aria-labelledby="pending-title" className="flex flex-col gap-1.5 rounded-[18px] bg-surface p-3.5 shadow-[0_2px_0_#eadfcc]">
          <h2 id="pending-title" className="text-xs font-extrabold text-muted">
            PENDENTES
          </h2>
          {invites.map((invite) => (
            <form key={invite.id} action={deleteInvite.bind(null, team.id, invite.id)} className="flex items-center gap-2 text-sm font-bold">
              <span className="min-w-0 flex-1 truncate">{invite.kind === "email" ? invite.email : `Link · ${invite.uses} ${invite.uses === 1 ? "uso" : "usos"}`}</span>
              <span className="text-xs text-muted">expira em {daysLeft(invite.expiresAt)} d</span>
              <button type="submit" aria-label="Cancelar convite" className="cursor-pointer rounded-lg px-2 py-1 text-xs font-extrabold text-alta hover:bg-sand">
                Cancelar
              </button>
            </form>
          ))}
        </section>
      )}
    </main>
  );
}

function daysLeft(iso: string) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}
