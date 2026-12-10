import type { Dispatch, Team } from "@repo/contracts";
import Image from "next/image";
import Link from "next/link";
import { findFire } from "@/features/fires/repository";
import { PRIORITY_LABEL } from "@/features/fires/components/priority";
import { getTeam, isCoordinator, myTeams } from "@/features/teams/repository";
import { AutoRefresh } from "../components/auto-refresh";
import { StatusButton } from "../components/dispatch-forms";
import { myDispatches, teamDispatches } from "../repository";
import { NEXT_STEP, STATUS_LABEL, ago } from "../status";

const label = "text-[11px] font-extrabold text-muted";

/**
 * The Despachos tab: mine first, from all my teams (the first open one as a hero with its next step); then, for
 * coordinators, the whole team's.
 */
export async function DispatchesPage({ teamId }: { teamId: string }) {
  const team = await getTeam(teamId);
  const coordinator = isCoordinator(team);
  const [mineOpen, mineClosed, teams, teamOpen, teamClosed] = await Promise.all([
    myDispatches("open"),
    myDispatches("closed"),
    myTeams(),
    coordinator ? teamDispatches(team.id, "open") : null,
    coordinator ? teamDispatches(team.id, "closed") : null,
  ]);
  const names = new Map(teams.map((t) => [t.id, t.name]));
  const [hero, ...rest] = mineOpen.items;
  const brigadista = team.roles.includes("brigadista") || !coordinator;
  return (
    <main className="flex flex-1 flex-col gap-3 p-4 pb-20">
      <AutoRefresh />
      <div>
        <h1 className="font-display text-2xl font-extrabold">{coordinator && !brigadista ? "Despachos" : "Meus despachos"}</h1>
        <p className="text-xs font-semibold text-muted">Atualiza sozinho a cada 15 s</p>
      </div>

      {brigadista && (
        <>
          <h2 className={label}>ABERTOS ({mineOpen.total})</h2>
          {!hero && <p className="rounded-[18px] bg-surface p-4 text-sm font-semibold text-muted">Nenhum despacho aberto. Quando a coordenação te enviar, aparece aqui.</p>}
          {hero && <Hero dispatch={hero} teamName={names.get(hero.teamId)} />}
          {rest.map((d) => (
            <Row key={d.id} dispatch={d} teamName={names.get(d.teamId)} />
          ))}
          {mineClosed.items.length > 0 && <h2 className={`mt-1 ${label}`}>FECHADOS</h2>}
          {mineClosed.items.slice(0, 5).map((d) => (
            <Row key={d.id} dispatch={d} teamName={names.get(d.teamId)} />
          ))}
        </>
      )}

      {coordinator && teamOpen && teamClosed && <TeamSection team={team} open={teamOpen.items} closed={teamClosed.items} total={teamOpen.total} />}
    </main>
  );
}

function TeamSection({ team, open, closed, total }: { team: Team; open: Dispatch[]; closed: Dispatch[]; total: number }) {
  return (
    <>
      <h2 className={`mt-2 ${label}`}>
        DA EQUIPE · ABERTOS ({total})
      </h2>
      {open.length === 0 && <p className="rounded-[18px] bg-surface p-4 text-sm font-semibold text-muted">Nenhum despacho aberto. Abra um foco e toque em Despachar.</p>}
      {open.map((d) => (
        <Row key={d.id} dispatch={d} teamName={team.name} showAssignees />
      ))}
      {closed.length > 0 && <h2 className={`mt-1 ${label}`}>DA EQUIPE · FECHADOS</h2>}
      {closed.slice(0, 5).map((d) => (
        <Row key={d.id} dispatch={d} teamName={team.name} showAssignees />
      ))}
    </>
  );
}

async function Hero({ dispatch, teamName }: { dispatch: Dispatch; teamName?: string }) {
  const fire = dispatch.fireId ? await findFire(dispatch.fireId) : null;
  const next = NEXT_STEP[dispatch.status];
  return (
    <section className="flex flex-col gap-2.5 rounded-[18px] border-2 border-primary bg-surface p-3.5">
      <div className="flex items-center gap-2.5">
        <Image src={`/brand/flame-${fire?.priority ?? "media"}.png`} alt="" width={30} height={30} className="size-[30px] object-contain" />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-extrabold leading-tight">{fire ? `Foco prioridade ${PRIORITY_LABEL[fire.priority].toLowerCase()}` : "Ponto no mapa"}</h3>
          <p className="truncate text-xs font-semibold text-muted">
            {teamName ?? "Equipe"} · enviado {ago(dispatch.createdAt)}
          </p>
        </div>
        <span className="rounded-lg bg-ink px-2 py-0.5 text-[11px] font-extrabold text-white">{STATUS_LABEL[dispatch.status]}</span>
      </div>
      <p className="text-xs font-bold text-muted">Com você: {dispatch.assignees.map((a) => a.name ?? "Convidado").join(", ")}</p>
      {next && <StatusButton dispatchId={dispatch.id} status={next.status} label={next.label} big />}
      <Link href={`/equipes/${dispatch.teamId}/despachos/${dispatch.id}`} className="cursor-pointer self-center text-sm font-extrabold text-primary hover:text-primary-dark">
        Abrir despacho e mensagens
      </Link>
    </section>
  );
}

function Row({ dispatch, teamName, showAssignees }: { dispatch: Dispatch; teamName?: string; showAssignees?: boolean }) {
  const names = dispatch.assignees.map((a) => a.name ?? "Convidado").join(", ");
  return (
    <Link href={`/equipes/${dispatch.teamId}/despachos/${dispatch.id}`} className="flex cursor-pointer items-center gap-2 rounded-2xl bg-surface p-3 shadow-[0_2px_0_#eadfcc] hover:bg-sand">
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="truncate text-sm">{showAssignees ? names || "Sem equipe" : (teamName ?? "Equipe")}</b>
        <span className="text-[11px] font-semibold text-muted">
          {dispatch.closedAt ? `fechado ${ago(dispatch.closedAt)}` : `atualizado ${ago(dispatch.updatedAt)}`}
        </span>
      </span>
      <span className="shrink-0 rounded-lg bg-ink px-2 py-0.5 text-[11px] font-extrabold text-white">{STATUS_LABEL[dispatch.status]}</span>
    </Link>
  );
}
