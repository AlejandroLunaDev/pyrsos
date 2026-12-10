import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { PRIORITY_LABEL, maxPriority, shortDate } from "@/features/fires/components/priority";
import { Mascot } from "@/shared/ui/mascot";
import { getAlert } from "../repository";
import { whatsappLink } from "../share";

const PIN = { alta: "d63a2a", media: "e8a020", baixa: "4c9a4c" } as const;

/** /aviso/[id]: public, no session. The fires the team was alerted about, frozen when it was sent. */
export async function AlertPage({ id }: { id: string }) {
  const [alert, h] = await Promise.all([getAlert(id), headers()]);
  const top = maxPriority(alert.summary);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const pins = alert.fires.map((f) => `pin-s+${PIN[f.priority]}(${f.lon},${f.lat})`).join(",");
  const title = alert.summary.alta > 0 ? `${alert.summary.alta} ${alert.summary.alta === 1 ? "foco" : "focos"} de prioridade alta` : "Focos mais urgentes";
  const share = whatsappLink(alert, `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`);
  return (
    <main className="flex flex-1 flex-col gap-3 pb-6">
      <header className="flex flex-col gap-0.5 bg-primary px-4 pb-4 pt-3 text-white">
        <span className="text-[11px] font-extrabold tracking-wide opacity-80">FOGO À VISTA · AVISO</span>
        <h1 className="font-display text-2xl font-extrabold leading-tight">{title}</h1>
        <span className="text-xs font-semibold opacity-90">
          {alert.municipality.name} · {alert.municipality.uf} · {new Date(alert.createdAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
        </span>
      </header>
      <div className="flex items-end gap-2 px-4">
        <Mascot priority={top} size={56} />
        <p className="rounded-[14px_14px_14px_4px] bg-surface px-3 py-2 text-[13px] font-bold leading-snug shadow-[0_2px_0_#eadfcc]">
          {alert.summary.total} focos em {alert.period} no município: {alert.summary.alta} de alta, {alert.summary.media} de média.
          {alert.baseName && ` Distâncias a partir da base ${alert.baseName}.`}
        </p>
      </div>
      {token && pins && (
        <div className="relative mx-4 h-[200px] overflow-hidden rounded-[18px] bg-[#ede6d3]">
          <Image src={`https://api.mapbox.com/styles/v1/mapbox/standard/static/${pins}/auto/400x200@2x?padding=30&access_token=${token}`} alt="Mapa dos focos do aviso" fill unoptimized className="object-cover" />
        </div>
      )}
      <ol className="flex flex-col gap-1.5 px-4">
        {alert.fires.map((f, i) => (
          <li key={f.id} className="flex items-center gap-2.5 rounded-2xl bg-surface p-2.5 shadow-[0_2px_0_#eadfcc]">
            <Image src={`/brand/flame-${f.priority}.png`} alt="" width={26} height={26} className="size-[26px] object-contain" />
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="text-sm">
                {i + 1}. {PRIORITY_LABEL[f.priority]} · {f.distanceKm !== null ? `a ${f.distanceKm.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km da base` : `${f.lat.toFixed(3)}, ${f.lon.toFixed(3)}`}
              </b>
              <span className="truncate text-[11px] font-semibold text-muted">
                visto {f.lastSeenLocal} · {f.biome ?? "—"} {f.detections > 1 ? `· detectado ${f.detections}×` : ""}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className="px-4 text-[11px] font-semibold text-muted">
        Fonte: INPE (focos de calor){alert.dataUpdatedAt ? ` · Dados de ${shortDate(alert.dataUpdatedAt.slice(0, 10).split("-").reverse().join("/"))}` : ""}. Página pública, sem login.
      </p>
      <div className="flex flex-col gap-2 px-4">
        <a href={share} target="_blank" rel="noreferrer" className="flex h-12 cursor-pointer items-center justify-center rounded-2xl bg-primary text-[15px] font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark">
          Compartilhar no WhatsApp
        </a>
        <Link href={`/municipios/${alert.municipality.id}`} className="cursor-pointer self-center text-sm font-extrabold text-primary hover:text-primary-dark">
          Ver o mapa ao vivo
        </Link>
      </div>
    </main>
  );
}
