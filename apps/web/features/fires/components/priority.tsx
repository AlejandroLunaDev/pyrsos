import type { FirePriority, FiresPage } from "@repo/contracts";

export const PRIORITY_LABEL: Record<FirePriority, string> = { alta: "Alta", media: "Média", baixa: "Baixa" };

// Always color + word; dark text on amber and green for contrast.
const CHIP: Record<FirePriority, string> = {
  alta: "bg-alta text-white",
  media: "bg-media text-ink",
  baixa: "bg-baixa text-ink",
};

export function PriorityChip({ priority, children }: { priority: FirePriority; children?: React.ReactNode }) {
  return <span className={`rounded-xl px-2.5 py-1 text-[13px] font-extrabold ${CHIP[priority]}`}>{children ?? PRIORITY_LABEL[priority]}</span>;
}

/** The highest priority present in a period, or null when there are no fires. */
export function maxPriority(summary: FiresPage["summary"]): FirePriority | null {
  if (summary.alta > 0) return "alta";
  if (summary.media > 0) return "media";
  return summary.baixa > 0 ? "baixa" : null;
}

/** 0.8213 → "0,82". */
export function formatScore(score: number) {
  return score.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** "08/12/2026" → "08/12". */
export function shortDate(date: string) {
  return date.slice(0, 5);
}

/** pt-BR number with up to `digits` decimals; null is "—" (sem dado). */
export function num(value: number | null, digits = 0) {
  return value === null ? "—" : value.toLocaleString("pt-BR", { maximumFractionDigits: digits });
}

/** "08/12/2026 21:30" → "21:30". */
export function time(local: string) {
  return local.slice(11);
}
