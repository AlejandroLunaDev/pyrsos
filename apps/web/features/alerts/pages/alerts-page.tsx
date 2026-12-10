import { headers } from "next/headers";
import Link from "next/link";
import { myBases } from "@/features/profile/repository";
import { getTeam } from "@/features/teams/repository";
import { NewAlert } from "../components/new-alert";
import { teamAlerts } from "../repository";
import { whatsappLink } from "../share";

/** A team's alerts: send a new one to WhatsApp, and the last 20 to resend or open. */
export async function AlertsPage({ teamId }: { teamId: string }) {
  const team = await getTeam(teamId);
  const [alerts, bases, h] = await Promise.all([teamAlerts(team.id), myBases(), headers()]);
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  return (
    <main className="flex flex-1 flex-col gap-3 p-4 pb-20">
      <div className="flex items-center gap-2">
        <Link href={`/equipes/${team.id}/equipe`} aria-label="Voltar" className="flex size-9 cursor-pointer items-center justify-center rounded-xl bg-surface shadow-[0_2px_0_#eadfcc] hover:bg-sand">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#26221C" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </Link>
        <div>
          <h1 className="font-display text-2xl font-extrabold leading-tight">Avisos enviados</h1>
          <p className="text-xs font-semibold text-muted">{team.name} · últimos 20</p>
        </div>
      </div>
      <NewAlert teamId={team.id} bases={bases} />
      {alerts.length === 0 && <p className="rounded-[18px] bg-surface p-4 text-sm font-semibold text-muted">Nenhum aviso ainda. Gere o primeiro acima.</p>}
      {alerts.map((a) => (
        <article key={a.id} className="flex flex-col gap-2 rounded-[18px] bg-surface p-3 shadow-[0_2px_0_#eadfcc]">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
            <span>{new Date(a.createdAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
            <span className="rounded-md bg-sand px-1.5 py-px">{a.period}</span>
            <span className="rounded-md bg-alta px-1.5 py-px text-white">{a.summary.alta} alta</span>
            <span className="rounded-md bg-media px-1.5 py-px">{a.summary.media} média</span>
          </div>
          <p className="text-xs font-semibold text-muted">
            {a.baseName ? `a partir de ${a.baseName}` : "sem base"} · enviado por {a.createdByName ?? "Convidado"}
          </p>
          <div className="flex gap-2">
            <a href={whatsappLink(a, origin)} target="_blank" rel="noreferrer" className="flex h-9 flex-1 cursor-pointer items-center justify-center rounded-xl bg-primary text-[13px] font-extrabold text-white hover:bg-primary-dark">
              Reenviar no WhatsApp
            </a>
            <Link href={`/aviso/${a.id}`} className="flex h-9 cursor-pointer items-center justify-center rounded-xl border-2 border-primary px-4 text-[13px] font-extrabold text-primary-dark hover:bg-sand">
              Abrir
            </Link>
          </div>
        </article>
      ))}
    </main>
  );
}
