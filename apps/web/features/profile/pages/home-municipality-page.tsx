import Form from "next/form";
import Link from "next/link";
import { z } from "zod";
import { searchMunicipalities } from "@/features/fires/repository";
import { setHomeMunicipality } from "../actions";
import { input } from "../components/profile-form";

const query = z.object({ s: z.string().trim().max(80).catch("") });

/** Where my map opens while I have no team. */
export async function HomeMunicipalityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { s } = query.parse(await searchParams);
  const results = s.length >= 2 ? await searchMunicipalities(s) : [];
  return (
    <main className="flex flex-1 flex-col gap-3 p-4">
      <Link href="/me" className="cursor-pointer text-sm font-extrabold text-primary hover:text-primary-dark">
        ← Perfil
      </Link>
      <h1 className="font-display text-2xl font-extrabold">Município de casa</h1>
      <Form action="/me/municipio" className="flex gap-2">
        <label htmlFor="home-s" className="sr-only">
          Buscar município
        </label>
        <input id="home-s" name="s" defaultValue={s} placeholder="Buscar município" autoComplete="off" className={`min-w-0 flex-1 ${input}`} />
        <button type="submit" className="h-11 cursor-pointer rounded-xl bg-sand px-4 text-sm font-extrabold hover:bg-line">
          Buscar
        </button>
      </Form>
      {s.length >= 2 && results.length === 0 && <p className="text-sm text-muted">Nenhum município encontrado para “{s}”.</p>}
      {results.map((m) => (
        <form key={m.id} action={setHomeMunicipality.bind(null, m.id)}>
          <button type="submit" className="flex min-h-11 w-full cursor-pointer items-center rounded-xl bg-surface px-3 text-left text-sm font-extrabold hover:bg-sand">
            {m.name} · {m.uf}
          </button>
        </form>
      ))}
    </main>
  );
}
