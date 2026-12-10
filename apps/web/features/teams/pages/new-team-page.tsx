import Link from "next/link";
import { z } from "zod";
import { MunicipalitySearch } from "@/features/fires/components/municipality-search";
import { NewTeamForm } from "../components/new-team-form";
import { municipalityOptions } from "../municipality-options";

const query = z.object({ s: z.string().trim().max(80).catch(""), municipality: z.coerce.number().int().optional().catch(undefined) });

/** Create a brigade: pick its municipality, name it; I become its coordinator. */
export async function NewTeamPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { s, municipality } = query.parse(await searchParams);
  const list = await municipalityOptions(s, municipality);
  return (
    <main className="flex flex-1 flex-col gap-4 p-4">
      <Link href="/equipes" className="cursor-pointer text-sm font-extrabold text-primary hover:text-primary-dark">
        ← Minhas equipes
      </Link>
      <h1 className="font-display text-2xl font-extrabold">Nova equipe</h1>
      <MunicipalitySearch label="Município que a brigada cobre" />
      <NewTeamForm title={list.title} options={list.options} selected={municipality} />
    </main>
  );
}
