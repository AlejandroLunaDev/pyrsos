import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Avatar } from "@/shared/ui/avatar";
import { MemberForms } from "../components/member-forms";
import { getTeam, isCoordinator, teamMembers } from "../repository";

/** Coordinators: one member, as a sheet over the team tab: call, WhatsApp, roles, remove. */
export async function MemberPage({ teamId, userId }: { teamId: string; userId: string }) {
  const team = await getTeam(teamId);
  if (!isCoordinator(team)) redirect(`/equipes/${team.id}/equipe`);
  const member = (await teamMembers(team.id)).find((m) => m.userId === userId);
  if (!member) notFound();
  const back = `/equipes/${team.id}/equipe`;
  const phone = member.phone?.replace(/\D/g, "");
  return (
    <main className="flex flex-1 flex-col justify-end bg-ink/40">
      <Link href={back} aria-label="Fechar" className="flex-1 cursor-pointer" />
      <section role="dialog" aria-modal="true" aria-labelledby="member-name" className="flex flex-col gap-3 rounded-t-[22px] bg-bg px-4 pb-20 pt-2">
        <span className="h-1 w-9 self-center rounded-full bg-[#d5ccbd]" aria-hidden="true" />
        <div className="flex items-center gap-3">
          <Avatar person={member} size={52} />
          <div className="min-w-0">
            <h1 id="member-name" className="truncate font-display text-xl font-extrabold">
              {member.name ?? "Convidado"}
            </h1>
            <p className="truncate text-xs font-semibold text-muted">
              {member.email ?? "entrou por link"} · na equipe desde {new Date(member.joinedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
            </p>
          </div>
        </div>
        {member.phone && phone && (
          <div className="flex items-center gap-2 rounded-xl bg-surface p-2.5 shadow-[0_2px_0_#eadfcc]">
            <span className="flex-1 text-sm font-extrabold">{member.phone}</span>
            <a href={`tel:${member.phone}`} className="cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-xs font-extrabold text-white hover:bg-primary-dark">
              Ligar
            </a>
            <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className="cursor-pointer rounded-lg border-2 border-primary px-3 py-1 text-xs font-extrabold text-primary-dark hover:bg-sand">
              WhatsApp
            </a>
          </div>
        )}
        <MemberForms teamId={team.id} userId={member.userId} roles={member.roles} />
      </section>
    </main>
  );
}
