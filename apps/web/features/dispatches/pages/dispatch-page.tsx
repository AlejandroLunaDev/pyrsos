import type { Dispatch, DispatchMessage, MemberLocation } from "@repo/contracts";
import Image from "next/image";
import Link from "next/link";
import { getTeam, isCoordinator } from "@/features/teams/repository";
import { AutoRefresh } from "../components/auto-refresh";
import { MessageForm, StatusButton } from "../components/dispatch-forms";
import { LocationReporter } from "../components/location-reporter";
import { me } from "@/features/profile/repository";
import { dispatchMessages, getDispatch, teamLocations } from "../repository";
import { NEXT_STEP, STATUS_LABEL, ago, clock, isOpen } from "../status";

const STEPS = ["enviado", "a_caminho", "no_local"] as const;

/**
 * One dispatch. The assignee gets the big next-step button and shares their position while the screen is open; the
 * coordinator follows the team on the map, sends instructions and can close it. A person with both roles gets both.
 */
export async function DispatchPage({ teamId, dispatchId }: { teamId: string; dispatchId: string }) {
  const [team, dispatch, messages, user] = await Promise.all([getTeam(teamId), getDispatch(dispatchId), dispatchMessages(dispatchId), me()]);
  const coordinator = isCoordinator(team);
  const assignee = dispatch.assignees.some((a) => a.userId === user.id);
  const open = isOpen(dispatch.status);
  const locations = coordinator ? (await teamLocations(team.id)).filter((l) => l.dispatchId === dispatch.id) : [];
  const next = NEXT_STEP[dispatch.status];
  const step = open ? STEPS.indexOf(dispatch.status as (typeof STEPS)[number]) : 3;

  return (
    <main className="flex flex-1 flex-col pb-20">
      {open && <AutoRefresh />}
      {open && assignee && <LocationReporter />}
      <div className="relative h-[200px] overflow-hidden bg-[#ede6d3]">
        <StaticMap dispatch={dispatch} locations={locations} />
        <Link href={`/equipes/${team.id}/despachos`} aria-label="Voltar aos despachos" className="absolute left-3 top-3 flex size-11 cursor-pointer items-center justify-center rounded-[14px] bg-surface shadow-[0_4px_12px_rgba(38,34,28,.16)] hover:bg-sand">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#26221C" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </Link>
        {open && <span className="absolute right-3 top-4 rounded-lg bg-surface px-2 py-1 text-[11px] font-extrabold shadow-[0_4px_12px_rgba(38,34,28,.16)]">Atualiza a cada 15 s</span>}
      </div>

      <div className="relative -mt-6 flex flex-col gap-3 rounded-t-3xl bg-bg px-4 pt-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-xs font-extrabold text-muted">{assignee ? "SEU DESPACHO" : "DESPACHO"} · {team.name}</span>
            <h1 className="font-display text-lg font-extrabold leading-tight">{dispatch.fireId ? "Foco no destino" : "Ponto no mapa"}</h1>
          </div>
          <span className={`shrink-0 rounded-xl px-2.5 py-1 text-[13px] font-extrabold ${open ? "bg-ink text-white" : "bg-baixa text-ink"}`}>{STATUS_LABEL[dispatch.status]}</span>
        </div>

        <ol aria-label="Status" className="grid grid-cols-4 gap-1">
          {["Enviado", "A caminho", "No local", "Fechado"].map((label, i) => (
            <li key={label} className="flex flex-col items-center gap-1 text-center text-[11px] font-extrabold">
              <span className={`h-2 w-full rounded ${i <= step ? "bg-primary" : "bg-[#d5ccbd]"}`} />
              <span className={i === step ? "text-primary-dark" : "text-muted"}>{label}</span>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[13px] font-bold text-muted">Equipe:</span>
          {dispatch.assignees.map((a) => (
            <span key={a.userId} className="rounded-lg bg-surface px-2 py-0.5 text-xs font-extrabold shadow-[0_2px_0_#eadfcc]">
              {a.userId === user.id ? "Você" : (a.name ?? "Convidado")}
            </span>
          ))}
        </div>
        {coordinator && locations.length > 0 && (
          <p className="text-xs font-bold text-muted">{locations.map((l) => `${l.name ?? "Convidado"} · visto ${ago(l.updatedAt)}`).join(" · ")}</p>
        )}

        {dispatch.fireId && (
          <Link href={`/equipes/${team.id}/focos/${encodeURIComponent(dispatch.fireId)}`} className="cursor-pointer self-start text-sm font-extrabold text-primary hover:text-primary-dark">
            Ver o foco →
          </Link>
        )}

        {assignee && open && next && <StatusButton dispatchId={dispatch.id} status={next.status} label={next.label} big />}
        {open && (assignee || coordinator) && (dispatch.status === "no_local" || coordinator) && (
          <div className="flex gap-2">
            {coordinator && <StatusButton dispatchId={dispatch.id} status="concluido" label="Concluído" />}
            <StatusButton dispatchId={dispatch.id} status="falso_alarme" label="Falso alarme" />
          </div>
        )}

        <section aria-label="Mensagens" className="flex flex-col gap-2 rounded-[18px] bg-sand p-2.5">
          <span className="self-center text-xs font-bold text-muted">Enviado às {clock(dispatch.createdAt)}</span>
          {messages.map((m) => (
            <Message key={m.id} message={m} mine={m.authorId === user.id} />
          ))}
        </section>
        {open && <MessageForm dispatchId={dispatch.id} />}
        {open && assignee && (
          <p className="flex items-center gap-1.5 text-xs font-bold text-muted">
            <span className="size-2 rounded-full bg-river" aria-hidden="true" />
            Sua localização é compartilhada com a equipe enquanto o app está aberto.
          </p>
        )}
      </div>
    </main>
  );
}

function Message({ message, mine }: { message: DispatchMessage; mine: boolean }) {
  const author = mine ? "Você" : (message.authorName ?? "Convidado");
  if (message.kind === "status") {
    const label = STATUS_LABEL[message.body as keyof typeof STATUS_LABEL] ?? message.body;
    return <span className="self-center rounded-[10px] bg-surface px-2.5 py-0.5 text-xs font-extrabold">{author}: {label.toLowerCase()} · {clock(message.createdAt)}</span>;
  }
  if (message.kind === "destination") {
    return <span className="self-center rounded-[10px] border-[1.5px] border-dashed border-terra bg-surface px-2.5 py-0.5 text-xs font-extrabold text-[#8a4a12]">Destino mudou · {clock(message.createdAt)}</span>;
  }
  return (
    <div className={`max-w-[80%] px-3 py-2 text-sm font-semibold ${mine ? "self-end rounded-[16px_16px_4px_16px] bg-primary text-white" : "self-start rounded-[16px_16px_16px_4px] bg-surface"}`}>
      {!mine && <b className="block text-xs text-muted">{author}</b>}
      {message.body}
    </div>
  );
}

/** A static Mapbox picture: the destination in red and each member of this dispatch in blue. */
function StaticMap({ dispatch, locations }: { dispatch: Dispatch; locations: MemberLocation[] }) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return null;
  const pins = [`pin-l+d63a2a(${dispatch.targetLon},${dispatch.targetLat})`, ...locations.map((l) => `pin-s+3e7cb1(${l.lon},${l.lat})`)].join(",");
  // Mapbox accepts padding only with "auto".
  const view = locations.length > 0 ? "auto/440x240@2x?padding=40&" : `${dispatch.targetLon},${dispatch.targetLat},11/440x240@2x?`;
  return (
    <Image
      src={`https://api.mapbox.com/styles/v1/mapbox/standard/static/${pins}/${view}access_token=${token}`}
      alt="Mapa do despacho: destino em vermelho, equipe em azul"
      fill
      unoptimized
      className="object-cover"
    />
  );
}
