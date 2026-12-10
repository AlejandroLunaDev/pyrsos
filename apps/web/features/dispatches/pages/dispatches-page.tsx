import type { Dispatch } from "@repo/contracts";
import Link from "next/link";
import { getTeam } from "@/features/teams/repository";
import { AutoRefresh } from "../components/auto-refresh";
import { teamDispatches } from "../repository";
import { STATUS_LABEL, ago } from "../status";

/** The Despachos tab: open first, then the last closed ones. Coordinators see the team's, brigadistas their own. */
export async function DispatchesPage({ teamId }: { teamId: string }) {
  const team = await getTeam(teamId);
  const [open, closed] = await Promise.all([teamDispatches(team.id, "open"), teamDispatches(team.id, "closed")]);
  return (
    <main className="flex flex-1 flex-col gap-3 p-4 pb-20">
      <AutoRefresh />
      <h1 className="font-display text-2xl font-extrabold">Despachos</h1>
      <h2 className="text-xs font-extrabold text-muted">ABERTOS ({open.total})</h2>
      {open.items.length === 0 && (
        <p className="rounded-[18px] bg-surface p-4 text-sm font-semibold text-muted">
          Nenhum despacho aberto. {team.roles.includes("coordenador") ? "Abra um foco e toque em Despachar." : "Quando a coordenação te enviar, aparece aqui."}
        </p>
      )}
      {open.items.map((d) => (
        <Row key={d.id} dispatch={d} />
      ))}
      {closed.items.length > 0 && (
        <>
          <h2 className="mt-2 text-xs font-extrabold text-muted">FECHADOS</h2>
          {closed.items.map((d) => (
            <Row key={d.id} dispatch={d} />
          ))}
        </>
      )}
    </main>
  );
}

function Row({ dispatch }: { dispatch: Dispatch }) {
  const names = dispatch.assignees.map((a) => a.name ?? "Convidado").join(", ");
  return (
    <Link href={`/equipes/${dispatch.teamId}/despachos/${dispatch.id}`} className="flex cursor-pointer flex-col gap-1 rounded-[18px] bg-surface p-3 shadow-[0_2px_0_#eadfcc] hover:bg-sand">
      <span className="flex items-center justify-between gap-2">
        <span className="truncate text-[15px] font-extrabold">{names || "Sem equipe"}</span>
        <span className="shrink-0 rounded-lg bg-ink px-2 py-0.5 text-[11px] font-extrabold text-white">{STATUS_LABEL[dispatch.status]}</span>
      </span>
      <span className="text-xs font-semibold text-muted">Atualizado {ago(dispatch.updatedAt)}</span>
    </Link>
  );
}
