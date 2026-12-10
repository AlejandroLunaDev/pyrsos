import type { FireDetail, FireFactors } from "@repo/contracts";
import Image from "next/image";
import Link from "next/link";
import { PRIORITY_LABEL, PriorityChip, formatScore, num, shortDate, time } from "../components/priority";
import { ShareLocation } from "../components/share-location";
import { TravelTime } from "../components/travel-time";
import { readNear } from "../near";
import { getFire } from "../repository";
import { explainScore } from "../rule";

const FACTOR = {
  fireRisk: { name: "Risco de fogo", icon: "thermo" },
  dryness: { name: "Seca", icon: "norain" },
  persistence: { name: "Persistência", icon: "satellite" },
  frp: { name: "Intensidade (FRP)", icon: "flame-alta" },
} as const satisfies Record<keyof FireFactors, { name: string; icon: string }>;

/** One fire and why it got its priority: each factor, its weight, and the scale with the thresholds. */
export async function FirePage({ id, backHref, children }: { id: string; backHref: string; children?: React.ReactNode }) {
  const near = await readNear();
  const fire = await getFire(id, near);
  const { lines } = explainScore(fire.factors, fire.rule);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const pin = `pin-l+d63a2a(${fire.lon},${fire.lat})`;

  return (
    <main className="flex flex-1 flex-col pb-24">
      <div className="relative h-[210px] overflow-hidden bg-[#ede6d3]">
        {token && (
          // Static Mapbox image: a picture of the spot, no map script needed.
          <Image
            src={`https://api.mapbox.com/styles/v1/mapbox/outdoors-v12/static/${pin}/${fire.lon},${fire.lat},11/390x210@2x?access_token=${token}`}
            alt={`Mapa do foco em ${fire.municipality}`}
            fill
            unoptimized
            className="object-cover"
          />
        )}
        <Link href={backHref} aria-label="Voltar" className="absolute left-3 top-3 flex size-11 cursor-pointer items-center justify-center rounded-[14px] bg-surface shadow-[0_4px_12px_rgba(38,34,28,.16)] hover:bg-sand">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#26221C" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </Link>
      </div>

      <div className="relative -mt-6 flex flex-col gap-3.5 rounded-t-3xl bg-bg px-4 pt-[18px]">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <PriorityChip priority={fire.priority} />
            <span className="text-sm font-extrabold text-muted">
              score {formatScore(fire.score)} · detectado {fire.detections}×
            </span>
          </div>
          <h1 className="font-display text-[28px] font-extrabold leading-tight">
            {fire.distanceKm === null ? `Foco em ${title(fire.municipality)}` : `Foco a ${num(fire.distanceKm, 1)} km de você`}
          </h1>
          <p className="text-sm font-semibold text-muted">
            {fire.detections > 1
              ? `Visto pela 1ª vez às ${time(fire.firstSeenLocal)} e pela última às ${time(fire.lastSeenLocal)} (hora local, ${shortDate(fire.lastSeenLocal)})`
              : `Visto às ${time(fire.lastSeenLocal)} (hora local, ${shortDate(fire.lastSeenLocal)})`}
          </p>
        </div>

        {near ? <TravelTime from={near} to={{ lat: fire.lat, lon: fire.lon }} /> : <ShareLocation />}

        <section id="regra" aria-labelledby="regra-title" className="flex scroll-mt-4 flex-col gap-2.5 rounded-[18px] bg-surface p-3.5 shadow-[0_2px_0_#eadfcc]">
          <h2 id="regra-title" className="font-display text-xl font-extrabold">
            Por que é {PRIORITY_LABEL[fire.priority].toLowerCase()}?
          </h2>
          <p className="text-[13px] font-semibold text-muted">
            Somo quatro sinais, cada um com seu peso. Sinal sem dado fica de fora e os pesos dos outros se reequilibram.
          </p>
          {lines.map((line) => (
            <div key={line.key} className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Image src={`/brand/${FACTOR[line.key].icon}.png`} alt="" width={28} height={28} className="size-7 object-contain" />
                <span className="flex-1 text-sm font-extrabold">
                  {FACTOR[line.key].name}
                  <span className="block text-xs font-semibold text-muted">{detail(line.key, fire)}</span>
                </span>
                <span className="text-right text-xs font-extrabold text-muted">
                  peso {num(line.weight, 2)}
                  {line.value !== null && line.effectiveWeight.toFixed(2) !== line.weight.toFixed(2) && <span className="block">→ {num(line.effectiveWeight, 2)}</span>}
                </span>
                <span className="w-16 text-right text-[15px] font-extrabold">{line.value === null ? "sem dado" : num(line.value, 2)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded bg-sand">
                {line.value !== null && <div className="h-full rounded bg-primary" style={{ width: `${Math.round(line.value * 100)}%` }} />}
              </div>
            </div>
          ))}
          <Scale score={fire.score} alta={fire.rule.thresholds.alta} media={fire.rule.thresholds.media} />
          {fire.riskDataDate && (
            <span className="self-start rounded-[10px] bg-sand px-2.5 py-1 text-xs font-extrabold">
              Risco e dias sem chuva: {fire.estimated ? "estimados com " : ""}dados de {shortDate(fire.riskDataDate)}
            </span>
          )}
        </section>

        <section aria-labelledby="dados-title" className="grid grid-cols-2 gap-3 rounded-[18px] bg-surface p-3.5 shadow-[0_2px_0_#eadfcc]">
          <h2 id="dados-title" className="col-span-2 font-display text-xl font-extrabold">
            Todos os dados
          </h2>
          {[
            ["Bioma", fire.biome ?? "—"],
            ["Dias sem chuva", num(fire.daysWithoutRain)],
            ["Risco de fogo", num(fire.fireRisk, 2)],
            ["Precipitação", fire.precipitation === null ? "—" : `${num(fire.precipitation, 1)} mm`],
            ["FRP", fire.frp === null ? "—" : `${num(fire.frp, 1)} MW`],
            ["Satélite", fire.satellite],
            ["Município", `${title(fire.municipality)} · ${fire.state}`],
            ["Coordenadas", `${num(fire.lat, 4)} · ${num(fire.lon, 4)}`],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-col">
              <span className="text-xs font-bold text-muted">{k}</span>
              <span className="text-[15px] font-extrabold">{v}</span>
            </div>
          ))}
        </section>
        {children}
      </div>
    </main>
  );
}

function detail(key: keyof FireFactors, fire: FireDetail) {
  if (key === "fireRisk") return fire.fireRisk === null ? "sem dado do INPE" : fire.estimated ? "INPE, estimado" : "INPE";
  if (key === "dryness") return fire.daysWithoutRain === null ? "sem dado do INPE" : `${fire.daysWithoutRain} dias sem chuva (30 = máximo)`;
  if (key === "persistence") return `${fire.detections} ${fire.detections === 1 ? "detecção" : "detecções"}, a última às ${time(fire.lastSeenLocal)}`;
  return fire.frp === null ? "sem dado" : `${num(fire.frp, 1)} MW, comparado com o ${fire.satellite} em 7 dias`;
}

/** The 0..1 scale: baixa, média and alta bands from the rule's thresholds, with this fire's score marked. */
function Scale({ score, alta, media }: { score: number; alta: number; media: number }) {
  const pct = (v: number) => `${v * 100}%`;
  return (
    <div className="mt-1 flex flex-col gap-1" role="img" aria-label={`Score ${formatScore(score)}: baixa abaixo de ${num(media, 2)}, média a partir de ${num(media, 2)}, alta a partir de ${num(alta, 2)}`}>
      <div className="flex h-3.5 overflow-hidden rounded-full">
        <span className="bg-baixa" style={{ width: pct(media) }} />
        <span className="bg-media" style={{ width: pct(alta - media) }} />
        <span className="flex-1 bg-alta" />
      </div>
      <div className="relative h-[18px] text-[11px] font-extrabold text-muted">
        <span className="absolute left-0">0</span>
        <span className="absolute -translate-x-1/2" style={{ left: pct(media) }}>{num(media, 2)}</span>
        <span className="absolute -translate-x-1/2" style={{ left: pct(alta) }}>{num(alta, 2)}</span>
        <span className="absolute right-0">1</span>
      </div>
      <div className="relative h-[18px] text-xs font-extrabold text-ink">
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: pct(Math.min(Math.max(score, 0.05), 0.95)) }}>
          ▲ {formatScore(score)}
        </span>
      </div>
    </div>
  );
}

/** INPE writes names in capitals: "MAZAGÃO" → "Mazagão". */
function title(name: string) {
  return name.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m) => m.toUpperCase()).replace(/ (D[aeo]s?) /gi, (m) => m.toLowerCase());
}
