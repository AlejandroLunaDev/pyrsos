import type { Municipality } from "@repo/contracts";
import Form from "next/form";
import Link from "next/link";
import { z } from "zod";
import { getMunicipality, searchMunicipalities } from "@/features/fires/repository";
import { NewTeamForm } from "../components/new-team-form";

const query = z.object({ s: z.string().trim().max(80).catch(""), municipality: z.coerce.number().int().optional().catch(undefined) });

/** Create a brigade: find its municipality, name it; I become its coordinator. */
export async function NewTeamPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { s, municipality } = query.parse(await searchParams);
  let options: Municipality[] = [];
  if (s.length >= 2) options = await searchMunicipalities(s);
  else if (municipality) options = [await getMunicipality(municipality)];
  return (
    <main className="flex flex-1 flex-col gap-4 p-4">
      <Link href="/equipes" className="cursor-pointer text-sm font-extrabold text-primary hover:text-primary-dark">
        ← Minhas equipes
      </Link>
      <h1 className="font-display text-2xl font-extrabold">Nova equipe</h1>
      <Form action="/equipes/nova" className="flex gap-2">
        <label htmlFor="team-s" className="sr-only">
          Buscar município
        </label>
        <input id="team-s" name="s" defaultValue={s} placeholder="Buscar município" autoComplete="off" className="h-11 min-w-0 flex-1 rounded-xl border-2 border-[#d5ccbd] bg-surface px-3 text-[15px] font-semibold outline-none focus:border-primary" />
        <button type="submit" className="h-11 cursor-pointer rounded-xl bg-sand px-4 text-sm font-extrabold hover:bg-line">
          Buscar
        </button>
      </Form>
      {s.length >= 2 && options.length === 0 && <p className="text-sm text-muted">Nenhum município encontrado para “{s}”. Confira a grafia.</p>}
      <NewTeamForm options={options} selected={municipality} />
    </main>
  );
}
