import Form from "next/form";
import Link from "next/link";
import { z } from "zod";
import { searchMunicipalities } from "../repository";

const searchQuery = z.object({ s: z.string().trim().max(80).catch("") });

/** Obligatory 2: find a municipality by name (accent-insensitive in the API: "pocone" finds POCONÉ). */
export async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { s } = searchQuery.parse(await searchParams);
  const results = s.length >= 2 ? await searchMunicipalities(s) : null;
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-4">
      <h1 className="font-display text-2xl font-extrabold">Buscar município</h1>
      <Form action="/municipios" className="flex gap-2">
        <label htmlFor="s" className="sr-only">
          Nome do município
        </label>
        <input
          id="s"
          name="s"
          defaultValue={s}
          placeholder="Ex.: Poconé"
          autoComplete="off"
          className="h-12 min-w-0 flex-1 rounded-2xl border-2 border-line bg-surface px-4 text-base font-semibold outline-none focus:border-primary"
        />
        <button type="submit" className="h-12 cursor-pointer rounded-2xl bg-primary px-5 font-extrabold text-white hover:bg-primary-dark">
          Buscar
        </button>
      </Form>
      {results?.length === 0 && <p className="text-muted">Nenhum município encontrado para “{s}”.</p>}
      {results && results.length > 0 && (
        <ul className="flex flex-col gap-2">
          {results.map((m) => (
            <li key={m.id}>
              <Link href={`/municipios/${m.id}`} className="flex min-h-14 cursor-pointer items-center rounded-2xl bg-surface px-4 text-[15px] font-extrabold hover:bg-sand">
                {m.name} · {m.uf}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
