import Image from "next/image";
import Link from "next/link";
import { myTeams } from "../repository";

/** Every team I am in, with my role; the active one is the one I open. */
export async function TeamsPage() {
  const teams = await myTeams();
  return (
    <main className="flex flex-1 flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-extrabold">Minhas equipes</h1>
        <Link href="/equipes/nova" className="flex h-10 cursor-pointer items-center rounded-xl bg-primary px-3 text-sm font-extrabold text-white hover:bg-primary-dark">
          + Nova equipe
        </Link>
      </div>
      {teams.length === 0 && (
        <p className="rounded-[18px] bg-surface p-4 text-sm font-semibold text-muted">
          Você ainda não está em nenhuma equipe. Crie a sua ou peça um convite à coordenação da sua brigada.
        </p>
      )}
      {teams.map((team) => (
        <Link key={team.id} href={`/equipes/${team.id}`} className="flex cursor-pointer items-center gap-3 rounded-[18px] bg-surface p-3 shadow-[0_2px_0_#eadfcc] hover:bg-sand">
          <Image src="/brand/truck.png" alt="" width={48} height={23} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-display text-lg font-extrabold leading-tight">{team.name}</span>
            <span className="truncate text-xs font-semibold text-muted">
              {team.municipality.name} · {team.municipality.uf} · {team.memberCount} {team.memberCount === 1 ? "membro" : "membros"}
            </span>
          </span>
          <span className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${team.roles.includes("coordenador") ? "bg-primary text-white" : "bg-sand"}`}>
            {team.roles.includes("coordenador") ? "Coordenador" : "Brigadista"}
          </span>
        </Link>
      ))}
      <Link href="/" className="mt-2 cursor-pointer text-sm font-extrabold text-primary hover:text-primary-dark">
        ← Voltar ao mapa
      </Link>
    </main>
  );
}
