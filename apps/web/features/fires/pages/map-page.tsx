import type { Fire, Municipality } from "@repo/contracts";
import Image from "next/image";
import Link from "next/link";
import { Mascot } from "@/shared/ui/mascot";
import { FireMap } from "../components/fire-map";
import { PRIORITY_LABEL, PriorityChip, formatScore, maxPriority, shortDate } from "../components/priority";
import { firePoints, hotMunicipalities, listFires, municipalityBoundary } from "../repository";
import { PERIODS, type MapQuery } from "../schema";

type Props = {
  municipality: Municipality;
  /** Team screens: its name on top, the Despachar button, and links under /equipes/[id]. */
  team?: { name: string };
  query: MapQuery;
  /** "/equipes/<id>" or "/municipios/<id>". */
  basePath: string;
};

/** The main screen: a municipality's fires on the map, with a bottom sheet of counts and the top fire. */
export async function MapPage({ municipality, team, query, basePath }: Props) {
  const [page, points, boundary] = await Promise.all([
    listFires({ municipality: municipality.id, period: query.period, pageSize: 1 }),
    firePoints(municipality.id, query.period),
    municipalityBoundary(municipality.id).catch(() => null), // the outline is decoration: the map works without it
  ]);
  const top = page.items[0];
  const priority = maxPriority(page.summary);
  const dataDate = top?.riskDataDate ?? null;
  const href = (period: string) => `${basePath}?period=${period}&heat=${query.heat}`;
  const bottom = team ? "bottom-[72px]" : "bottom-0"; // above the tab bar, which only team screens have

  return (
    <main className="relative h-dvh overflow-hidden bg-[#ede6d3]">
      <FireMap bbox={municipality.bbox} boundary={boundary} points={points} heat={query.heat === "1"} fireHref={`${basePath}/focos`} />

      <div className="absolute inset-x-3 top-3 z-10 flex flex-col gap-2">
        <div className="flex items-center gap-2.5 rounded-[20px] bg-surface py-2.5 pl-4 pr-2.5 shadow-[0_6px_18px_rgba(38,34,28,.14)]">
          <div className="flex min-w-0 flex-1 flex-col">
            {team ? (
              <Link href="/equipes" className="cursor-pointer text-xs font-bold text-muted hover:text-ink">
                {team.name} ▾
              </Link>
            ) : (
              <span className="text-xs font-bold text-muted">Município</span>
            )}
            <h1 className="truncate font-display text-[19px] font-bold leading-tight">
              {municipality.name} · {municipality.uf}
            </h1>
          </div>
          <Link href="/municipios" aria-label="Buscar município" className="flex size-11 cursor-pointer items-center justify-center rounded-[14px] bg-sand hover:bg-line">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#26221C" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>
          </Link>
          <Link href="/me" aria-label="Minha conta" className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-primary text-white hover:bg-primary-dark">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
            </svg>
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <nav aria-label="Período" className="flex rounded-[14px] bg-surface p-1 shadow-[0_4px_12px_rgba(38,34,28,.12)]">
            {PERIODS.map((period) => (
              <Link
                key={period}
                href={href(period)}
                aria-current={period === query.period ? "page" : undefined}
                className={`flex h-9 min-w-12 cursor-pointer items-center justify-center rounded-[10px] px-2.5 text-sm font-extrabold ${period === query.period ? "bg-primary text-white" : "hover:bg-sand"}`}
              >
                {period}
              </Link>
            ))}
          </nav>
          {dataDate && (
            <span className="flex items-center gap-1 rounded-[14px] bg-surface py-1.5 pl-1.5 pr-2.5 text-[13px] font-extrabold shadow-[0_4px_12px_rgba(38,34,28,.12)]">
              <Image src="/brand/satellite.png" alt="" width={26} height={26} className="h-auto w-[26px]" />
              Dados de {shortDate(dataDate)}
            </span>
          )}
        </div>
      </div>

      {page.summary.total === 0 ? (
        <EmptyState period={query.period} bottom={bottom} />
      ) : (
        <>
          <section aria-labelledby="sheet-title" className={`absolute inset-x-0 z-10 flex flex-col gap-2.5 rounded-t-[26px] bg-bg px-4 pb-3.5 pt-2 shadow-[0_-8px_24px_rgba(38,34,28,.16)] ${bottom}`}>
            {/* Faísca sits on top of the sheet, whatever its height. */}
            <Link href="/chat" aria-label="Falar com a Faísca" className="absolute bottom-full left-3 mb-3 flex cursor-pointer items-end gap-2">
              <Mascot priority={priority} />
              <span className="max-w-[170px] rounded-[16px_16px_16px_4px] bg-surface px-3 py-2 text-[13px] font-bold leading-snug text-ink shadow-[0_4px_12px_rgba(38,34,28,.16)]">
                {speech(page.summary)}
              </span>
            </Link>
            <span className="h-[5px] w-11 self-center rounded-sm bg-[#d5ccbd]" aria-hidden="true" />
            <div className="flex items-baseline justify-between">
              <h2 id="sheet-title" className="font-display text-[22px] font-extrabold">
                {page.summary.total} {page.summary.total === 1 ? "foco" : "focos"} em {query.period}
              </h2>
              <Link href={`${basePath}/focos?period=${query.period}`} className="cursor-pointer text-sm font-extrabold text-primary hover:text-primary-dark">
                Ver lista
              </Link>
            </div>
            <div className="flex gap-1.5">
              {(["alta", "media", "baixa"] as const).map((p) => (
                <PriorityChip key={p} priority={p}>
                  {page.summary[p]} {PRIORITY_LABEL[p]}
                </PriorityChip>
              ))}
            </div>
            {top && <TopFire fire={top} href={`${basePath}/focos/${encodeURIComponent(top.id)}`} />}
            {team && top && (
              <Link
                href={`${basePath}/focos/${encodeURIComponent(top.id)}#despachar`}
                className="flex h-12 cursor-pointer items-center justify-center rounded-2xl bg-primary text-[15px] font-extrabold text-white shadow-[0_4px_0_#2c4229] hover:bg-primary-dark"
              >
                Despachar
              </Link>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function speech(summary: { alta: number; media: number; total: number }) {
  if (summary.alta > 0) return `${summary.alta} ${summary.alta === 1 ? "foco" : "focos"} de prioridade alta. Despacho a equipe?`;
  if (summary.media > 0) return `${summary.media} ${summary.media === 1 ? "foco" : "focos"} de prioridade média. Fico de olho.`;
  return "Só focos de prioridade baixa. Tudo sob controle.";
}

function TopFire({ fire, href }: { fire: Fire; href: string }) {
  const facts = [fire.biome, fire.daysWithoutRain === null ? null : `${fire.daysWithoutRain} dias sem chuva`, fire.frp === null ? null : `${Math.round(fire.frp)} MW`]
    .filter(Boolean)
    .join(" · ");
  return (
    <Link href={href} className="flex cursor-pointer items-center gap-2.5 rounded-[18px] bg-surface p-2.5 shadow-[0_2px_0_#eadfcc] hover:bg-sand">
      <Image src={`/brand/flame-${fire.priority}.png`} alt="" width={40} height={40} className="size-10 object-contain" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-extrabold">
          {PRIORITY_LABEL[fire.priority]} · {formatScore(fire.score)}
          {fire.detections > 1 && <span className="text-[13px] font-bold text-muted"> · detectado {fire.detections}×</span>}
        </span>
        <span className="truncate text-xs font-semibold text-muted">{facts || "—"}</span>
      </span>
      {fire.distanceKm !== null && <span className="whitespace-nowrap text-[15px] font-extrabold">{fire.distanceKm.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km</span>}
    </Link>
  );
}

/** No fires in the period: Faísca calm, and where Brazil is burning instead. */
async function EmptyState({ period, bottom }: { period: MapQuery["period"]; bottom: string }) {
  const hot = await hotMunicipalities(period);
  return (
    <>
      <div className="absolute inset-x-0 top-[120px] z-10 flex flex-col items-center gap-2">
        <Mascot priority={null} size={132} />
        <div className="mt-2 rounded-[18px] bg-surface px-4 py-2.5 text-center shadow-[0_4px_12px_rgba(38,34,28,.14)]">
          <h2 className="font-display text-2xl font-extrabold text-primary-dark">Nenhum foco {period === "24h" ? "hoje" : `em ${period}`}</h2>
          <p className="text-sm font-semibold text-muted">Tudo calmo no município. Eu fico de olho.</p>
        </div>
      </div>
      <section aria-labelledby="hot-title" className={`absolute inset-x-0 z-10 flex max-h-[45dvh] ${bottom} flex-col gap-2 overflow-y-auto rounded-t-[26px] bg-bg px-4 pb-3.5 pt-2 shadow-[0_-8px_24px_rgba(38,34,28,.16)]`}>
        <span className="h-[5px] w-11 shrink-0 self-center rounded-sm bg-[#d5ccbd]" aria-hidden="true" />
        <h2 id="hot-title" className="font-display text-xl font-extrabold">
          Municípios com focos {period === "24h" ? "hoje" : `em ${period}`}
        </h2>
        <p className="text-[13px] font-semibold text-muted">Mais focos de prioridade alta primeiro</p>
        {hot.length === 0 && <p className="text-sm text-muted">Nenhum foco no Brasil neste período.</p>}
        {hot.map((h) => (
          <Link
            key={h.municipality.id}
            href={`/municipios/${h.municipality.id}?period=${period}`}
            className="flex min-h-14 cursor-pointer items-center gap-2.5 rounded-2xl bg-surface px-2.5 py-2 hover:bg-sand"
          >
            <Image src={`/brand/flame-${h.maxPriority}.png`} alt={`Prioridade máxima ${PRIORITY_LABEL[h.maxPriority]}`} width={34} height={34} className="size-[34px] object-contain" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[15px] font-extrabold">
                {h.municipality.name} · {h.municipality.uf}
              </span>
              <span className="text-xs font-semibold text-muted">
                {h.alta} de alta · {h.total} {h.total === 1 ? "foco" : "focos"}
              </span>
            </span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B6257" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </Link>
        ))}
      </section>
    </>
  );
}
