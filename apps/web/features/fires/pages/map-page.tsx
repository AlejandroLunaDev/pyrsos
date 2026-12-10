import type { Fire, Municipality, Weather } from "@repo/contracts";
import Image from "next/image";
import Link from "next/link";
import { Mascot } from "@/shared/ui/mascot";
import { Sheet } from "@/shared/ui/sheet";
import { FireMap } from "../components/fire-map";
import { PRIORITY_LABEL, PriorityChip, formatScore, maxPriority, shortDate } from "../components/priority";
import { firePoints, hotMunicipalities, listFires, municipalityBoundary, municipalityWeather } from "../repository";
import { PERIODS, type MapQuery } from "../schema";

type Props = {
  municipality: Municipality;
  /** Team screens: its name on top, Despachar and Avisar equipe, and links under /equipes/[id]. */
  team?: { id: string; name: string };
  query: MapQuery;
  /** "/equipes/<id>" or "/municipios/<id>". */
  basePath: string;
  /** Coordinators: team members on a dispatch, on the map. */
  members?: { id: string; lat: number; lon: number; label: string }[];
};

/** The main screen: a municipality's fires on the map, with a bottom sheet of counts and the top fire. */
export async function MapPage({ municipality, team, query, basePath, members }: Props) {
  const [page, points, boundary, weather] = await Promise.all([
    listFires({ municipality: municipality.id, period: query.period, pageSize: 1 }),
    firePoints(municipality.id, query.period),
    municipalityBoundary(municipality.id).catch(() => null), // the outline is decoration: the map works without it
    municipalityWeather(municipality.id),
  ]);
  const top = page.items[0];
  const priority = maxPriority(page.summary);
  const dataDate = top?.riskDataDate ?? null;
  const href = (period: string) => `${basePath}?period=${period}&heat=${query.heat}`;
  return (
    <main className="relative h-dvh overflow-hidden bg-[#ede6d3]">
      <FireMap bbox={municipality.bbox} boundary={boundary} points={points} heat={query.heat === "1"} fireHref={`${basePath}/focos`} members={members} />

      <div className="absolute inset-x-3 top-3 z-10 flex flex-col gap-1.5">
        <div className="flex items-center gap-2 rounded-2xl bg-surface py-1.5 pl-3 pr-1.5 shadow-[0_4px_14px_rgba(38,34,28,.12)]">
          <div className="flex min-w-0 flex-1 flex-col">
            {team ? (
              <Link href="/equipes" className="cursor-pointer text-[11px] font-bold text-muted hover:text-ink">
                {team.name} ▾
              </Link>
            ) : (
              <span className="text-[11px] font-bold text-muted">Município</span>
            )}
            <h1 className="truncate font-display text-base font-bold leading-tight">
              {municipality.name} · {municipality.uf}
            </h1>
          </div>
          <Link href="/municipios" aria-label="Buscar município" className="flex size-9 cursor-pointer items-center justify-center rounded-xl bg-sand hover:bg-line">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#26221C" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>
          </Link>
          <Link href="/me" aria-label="Minha conta" className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-primary text-white hover:bg-primary-dark">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
            </svg>
          </Link>
        </div>
        <div className="flex items-center gap-1.5">
          <nav aria-label="Período" className="flex rounded-xl bg-surface p-0.5 shadow-[0_3px_10px_rgba(38,34,28,.1)]">
            {PERIODS.map((period) => (
              <Link
                key={period}
                href={href(period)}
                aria-current={period === query.period ? "page" : undefined}
                className={`flex h-7 min-w-10 cursor-pointer items-center justify-center rounded-[10px] px-2 text-xs font-extrabold ${period === query.period ? "bg-primary text-white" : "hover:bg-sand"}`}
              >
                {period}
              </Link>
            ))}
          </nav>
          {dataDate && (
            <span className="flex items-center gap-1 whitespace-nowrap rounded-xl bg-surface py-1 pl-1 pr-2 text-[11px] font-extrabold shadow-[0_3px_10px_rgba(38,34,28,.1)]">
              <Image src="/brand/satellite.png" alt="" width={18} height={18} className="h-auto w-[18px]" />
              Dados de {shortDate(dataDate)}
            </span>
          )}
          {!team && (
            <Link href={`/equipes/nova?municipality=${municipality.id}`} className="ml-auto cursor-pointer whitespace-nowrap rounded-xl bg-primary px-2.5 py-1.5 text-[11px] font-extrabold text-white shadow-[0_3px_10px_rgba(38,34,28,.1)] hover:bg-primary-dark">
              Criar equipe
            </Link>
          )}
        </div>
      </div>

      {page.summary.total === 0 ? (
        <EmptyState period={query.period} />
      ) : (
        <Sheet
          label="Resumo dos focos"
          className="bottom-14"
          above={
            <Link href={team ? `/chat?equipe=${team.id}` : "/chat"} aria-label="Falar com a Faísca" className="flex cursor-pointer items-end gap-1.5">
              <Mascot priority={priority} size={52} />
              <span className="max-w-[160px] rounded-[14px_14px_14px_4px] bg-surface px-2.5 py-1.5 text-xs font-bold leading-snug text-ink shadow-[0_3px_10px_rgba(38,34,28,.14)]">
                {speech(page.summary)}
              </span>
            </Link>
          }
          peek={
            <>
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-lg font-extrabold">
                  {page.summary.total} {page.summary.total === 1 ? "foco" : "focos"} em {query.period}
                </h2>
                <Link href={`${basePath}/focos?period=${query.period}`} className="cursor-pointer text-xs font-extrabold text-primary hover:text-primary-dark">
                  Ver lista
                </Link>
              </div>
              <div className="flex gap-1">
                {(["alta", "media", "baixa"] as const).map((p) => (
                  <PriorityChip key={p} priority={p}>
                    {page.summary[p]} {PRIORITY_LABEL[p]}
                  </PriorityChip>
                ))}
              </div>
            </>
          }
        >
          {top && <TopFire fire={top} href={`${basePath}/focos/${encodeURIComponent(top.id)}`} />}
          <WeatherLine weather={weather} />
          {team && top && (
            <div className="flex gap-2">
              <Link
                href={`${basePath}/focos/${encodeURIComponent(top.id)}#despachar`}
                className="flex h-10 flex-1 cursor-pointer items-center justify-center rounded-xl bg-primary text-sm font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark"
              >
                Despachar
              </Link>
              <Link href={`/equipes/${team.id}/avisos`} className="flex h-10 flex-1 cursor-pointer items-center justify-center rounded-xl border-2 border-primary bg-surface text-sm font-extrabold text-primary-dark hover:bg-sand">
                Avisar equipe
              </Link>
            </div>
          )}
        </Sheet>
      )}
    </main>
  );
}

/** Weather now at the municipality: context, never part of the score; nothing when Open-Meteo is down. */
function WeatherLine({ weather }: { weather: Weather | null }) {
  if (!weather) return <p className="text-[11px] font-semibold text-muted">Clima indisponível agora.</p>;
  const n = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl bg-sand px-2.5 py-1.5 text-[11px] font-bold">
      <span>{n(weather.temperatureC)} °C</span>
      <span>umidade {n(weather.relativeHumidity)}%</span>
      <span>
        vento {weather.windDirection} {n(weather.windSpeedKmh)} km/h
      </span>
      {weather.precipitationMm > 0 && <span>chuva {weather.precipitationMm} mm</span>}
      <span className="ml-auto font-semibold text-muted">Open-Meteo, agora</span>
    </p>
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
    <Link href={href} className="flex cursor-pointer items-center gap-2 rounded-2xl bg-surface p-2 shadow-[0_2px_0_#eadfcc] hover:bg-sand">
      <Image src={`/brand/flame-${fire.priority}.png`} alt="" width={30} height={30} className="size-[30px] object-contain" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-extrabold">
          {PRIORITY_LABEL[fire.priority]} · {formatScore(fire.score)}
          {fire.detections > 1 && <span className="text-xs font-bold text-muted"> · detectado {fire.detections}×</span>}
        </span>
        <span className="truncate text-[11px] font-semibold text-muted">{facts || "—"}</span>
      </span>
      {fire.distanceKm !== null && <span className="whitespace-nowrap text-sm font-extrabold">{fire.distanceKm.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km</span>}
    </Link>
  );
}

/** No fires in the period: Faísca calm, and where Brazil is burning instead. */
async function EmptyState({ period }: { period: MapQuery["period"] }) {
  const hot = await hotMunicipalities(period);
  return (
    <>
      <div className="absolute inset-x-0 top-[100px] z-10 flex flex-col items-center gap-1.5">
        <Mascot priority={null} size={88} />
        <div className="mt-1 rounded-2xl bg-surface px-3.5 py-2 text-center shadow-[0_3px_10px_rgba(38,34,28,.12)]">
          <h2 className="font-display text-lg font-extrabold text-primary-dark">Nenhum foco {period === "24h" ? "hoje" : `em ${period}`}</h2>
          <p className="text-xs font-semibold text-muted">Tudo calmo no município. Eu fico de olho.</p>
        </div>
      </div>
      <section aria-labelledby="hot-title" className="absolute inset-x-0 bottom-14 z-10 flex max-h-[42dvh] flex-col gap-1.5 overflow-y-auto rounded-t-[22px] bg-bg px-3.5 pb-3 pt-2 shadow-[0_-6px_20px_rgba(38,34,28,.14)]">
        <span className="h-1 w-9 shrink-0 self-center rounded-full bg-[#d5ccbd]" aria-hidden="true" />
        <h2 id="hot-title" className="font-display text-base font-extrabold">
          Municípios com focos {period === "24h" ? "hoje" : `em ${period}`}
        </h2>
        <p className="text-[11px] font-semibold text-muted">Mais focos de prioridade alta primeiro</p>
        {hot.length === 0 && <p className="text-sm text-muted">Nenhum foco no Brasil neste período.</p>}
        {hot.map((h) => (
          <Link
            key={h.municipality.id}
            href={`/municipios/${h.municipality.id}?period=${period}`}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-surface px-2 py-1.5 hover:bg-sand"
          >
            <Image src={`/brand/flame-${h.maxPriority}.png`} alt={`Prioridade máxima ${PRIORITY_LABEL[h.maxPriority]}`} width={26} height={26} className="size-[26px] object-contain" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-extrabold">
                {h.municipality.name} · {h.municipality.uf}
              </span>
              <span className="text-[11px] font-semibold text-muted">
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
