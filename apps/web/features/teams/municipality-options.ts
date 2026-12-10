import "server-only";
import type { Municipality } from "@repo/contracts";
import { getMunicipality, hotMunicipalities, searchMunicipalities } from "@/features/fires/repository";

export type MunicipalityOption = { municipality: Municipality; note: string };

/** For picking a team's municipality: the search results, or before typing, where there are fires today. */
export async function municipalityOptions(s: string, selected?: number): Promise<{ title: string; options: MunicipalityOption[] }> {
  const [hot, found, chosen] = await Promise.all([
    hotMunicipalities("24h"),
    s.length >= 2 ? searchMunicipalities(s) : null,
    selected && s.length < 2 ? getMunicipality(selected) : null,
  ]);
  const today = new Map(hot.map((h) => [h.municipality.id, h.total]));
  // Only the top 8 are known: a search result outside them shows just its state, never a false "no fires".
  const note = (m: Municipality) => (today.has(m.id) ? `${m.uf} · ${today.get(m.id)} focos hoje` : m.uf);
  if (found) return { title: found.length ? "Resultados" : `Nenhum município encontrado para “${s}”`, options: found.map((m) => ({ municipality: m, note: note(m) })) };
  const list = [...(chosen ? [chosen] : []), ...hot.map((h) => h.municipality).filter((m) => m.id !== chosen?.id)];
  return { title: "Municípios com focos hoje", options: list.map((m) => ({ municipality: m, note: note(m) })) };
}
