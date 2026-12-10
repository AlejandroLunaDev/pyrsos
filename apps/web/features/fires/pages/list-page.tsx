import type { Fire, Municipality } from "@repo/contracts";
import Image from "next/image";
import Link from "next/link";
import { PRIORITY_LABEL, PriorityChip, formatScore, num, shortDate, time } from "../components/priority";
import { ShareLocation } from "../components/share-location";
import { readNear } from "../near";
import { listFires } from "../repository";
import { type ListQuery } from "../schema";

const SORT_LABEL = { priority: "Prioridade", recent: "Mais recentes", distance: "Distância" } as const;
const PAGE_SIZE = 20;

/** Obligatory 3: the municipality's fires ranked by priority (or recency, or distance), with every field. */
export async function ListPage({ municipality, query, basePath }: { municipality: Municipality; query: ListQuery; basePath: string }) {
  const near = await readNear();
  const sort = query.sort === "distance" && !near ? "priority" : query.sort; // distance needs a position
  const page = await listFires({ municipality: municipality.id, period: query.period, sort, page: query.page, pageSize: PAGE_SIZE, near });
  const dataDate = page.items.find((f) => f.riskDataDate)?.riskDataDate;
  const href = (changes: Partial<ListQuery>) => {
    const next = { ...query, ...changes };
    return `${basePath}/focos?period=${next.period}&sort=${next.sort}&page=${next.page}`;
  };
  const lastPage = Math.max(1, Math.ceil(page.total / PAGE_SIZE));

  return (
    <main className="flex flex-1 flex-col pb-24">
      <header className="flex flex-col gap-2.5 rounded-b-3xl bg-primary px-4 py-3.5 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-display text-[26px] font-extrabold leading-tight">Focos em {query.period}</h1>
            <p className="truncate text-[13px] font-bold opacity-90">
              {municipality.name} · {municipality.uf}
              {dataDate && ` · Dados de ${shortDate(dataDate)}`}
            </p>
          </div>
          {page.items[0] && (
            <Link href={`${basePath}/focos/${encodeURIComponent(page.items[0].id)}#regra`} className="shrink-0 cursor-pointer rounded-xl border-2 border-white/60 px-2.5 py-1.5 text-[13px] font-extrabold hover:bg-white/10">
              Como priorizo?
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["alta", "media", "baixa"] as const).map((p) => (
            <PriorityChip key={p} priority={p}>
              {page.summary[p]} {PRIORITY_LABEL[p]}
            </PriorityChip>
          ))}
          <span className="px-0.5 text-[13px] font-bold">
            {page.summary.total} focos · {page.summary.detections} detecções
          </span>
        </div>
      </header>

      <nav aria-label="Ordenar por" className="flex flex-wrap gap-1.5 px-4 pb-1 pt-3">
        {(["priority", "recent", "distance"] as const).map((s) => (
          <Link
            key={s}
            href={href({ sort: s, page: 1 })}
            aria-current={s === sort ? "page" : undefined}
            className={`flex h-[38px] cursor-pointer items-center rounded-xl border-2 px-3 text-[13px] font-extrabold ${s === sort ? "border-primary bg-primary text-white" : "border-[#d5ccbd] bg-surface hover:bg-sand"}`}
          >
            {SORT_LABEL[s]}
          </Link>
        ))}
      </nav>
      {!near && (
        <div className="px-4 pt-2">
          <ShareLocation />
        </div>
      )}

      <ul className="flex flex-col gap-2.5 px-4 pb-4 pt-2">
        {page.items.length === 0 && <li className="py-8 text-center text-muted">{page.total > 0 ? "Esta página está vazia." : `Nenhum foco em ${query.period}.`}</li>}
        {page.items.map((fire) => (
          <li key={fire.id}>
            <FireCard fire={fire} href={`${basePath}/focos/${encodeURIComponent(fire.id)}`} />
          </li>
        ))}
      </ul>

      {lastPage > 1 && (
        <nav aria-label="Páginas" className="flex items-center justify-between px-4 text-sm font-extrabold">
          {query.page > 1 ? <Link href={href({ page: query.page - 1 })} className="cursor-pointer text-primary hover:text-primary-dark">← Anterior</Link> : <span />}
          <span className="text-muted">
            {query.page} de {lastPage}
          </span>
          {query.page < lastPage ? <Link href={href({ page: query.page + 1 })} className="cursor-pointer text-primary hover:text-primary-dark">Próxima →</Link> : <span />}
        </nav>
      )}
    </main>
  );
}

function FireCard({ fire, href }: { fire: Fire; href: string }) {
  const seen = fire.detections > 1 ? `visto ${time(fire.lastSeenLocal)} · desde ${time(fire.firstSeenLocal)}` : `visto ${time(fire.lastSeenLocal)}`;
  const cell = "rounded-[10px] bg-sand px-2 py-1.5";
  return (
    <Link href={href} className="flex cursor-pointer flex-col gap-2 rounded-[18px] bg-surface p-3 shadow-[0_2px_0_#eadfcc] hover:shadow-[0_3px_0_#d5ccbd]">
      <span className="flex items-center gap-2.5">
        <Image src={`/brand/flame-${fire.priority}.png`} alt="" width={36} height={36} className="size-9 object-contain" />
        <span className="flex flex-1 flex-col">
          <span className="flex items-center gap-1.5">
            <PriorityChip priority={fire.priority} />
            <span className="text-sm font-extrabold">{formatScore(fire.score)}</span>
          </span>
          <span className="text-xs font-bold text-muted">{seen} (hora local)</span>
        </span>
        {fire.distanceKm !== null && <span className="font-display text-lg font-extrabold">{num(fire.distanceKm, 1)} km</span>}
      </span>
      <span className="grid grid-cols-3 gap-1.5 text-xs font-bold">
        <span className={cell}>{fire.biome ?? "—"}</span>
        <span className={cell}>{fire.daysWithoutRain === null ? "—" : `${fire.daysWithoutRain} d sem chuva`}</span>
        <span className={cell}>{fire.fireRisk === null ? "—" : `risco ${num(fire.fireRisk, 2)}${fire.estimated ? " est." : ""}`}</span>
        <span className={cell}>{fire.frp === null ? "—" : `${num(fire.frp)} MW`}</span>
        <span className={`${cell} col-span-2`}>detectado {fire.detections}×</span>
      </span>
    </Link>
  );
}
