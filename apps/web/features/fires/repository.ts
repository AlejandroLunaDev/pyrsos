import "server-only";
import type { FirePeriod, FirePoint, FireSort, FiresPage, HotMunicipality, Municipality, MunicipalityBoundary } from "@repo/contracts";
import { cacheLife, cacheTag } from "next/cache";
import { publicApi } from "@/shared/api";

// Shared reads: INPE data is the same for everyone and changes when a new file is loaded (about every 30 min).
export const FIRES_TAG = "fires";

export async function listFires(query: {
  municipality: number;
  period: FirePeriod;
  sort?: FireSort;
  page?: number;
  pageSize?: number;
}): Promise<FiresPage> {
  "use cache";
  cacheLife("minutes");
  cacheTag(FIRES_TAG);
  return publicApi<FiresPage>("/fires", { query });
}

export async function firePoints(municipality: number, period: FirePeriod): Promise<FirePoint[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(FIRES_TAG);
  return publicApi<FirePoint[]>("/fires/map", { query: { municipality, period } });
}

export async function hotMunicipalities(period: FirePeriod = "24h"): Promise<HotMunicipality[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(FIRES_TAG);
  return publicApi<HotMunicipality[]>("/fires/hot", { query: { period, limit: 8 } });
}

export async function getMunicipality(id: number): Promise<Municipality> {
  "use cache";
  cacheLife("days");
  return publicApi<Municipality>(`/municipalities/${id}`);
}

export async function municipalityBoundary(id: number): Promise<MunicipalityBoundary> {
  "use cache";
  cacheLife("days");
  return publicApi<MunicipalityBoundary>(`/municipalities/${id}/boundary`);
}

export async function searchMunicipalities(s: string): Promise<Municipality[]> {
  "use cache";
  cacheLife("days");
  const page = await publicApi<{ items: Municipality[] }>("/municipalities", { query: { s, pageSize: 20 } });
  return page.items;
}
