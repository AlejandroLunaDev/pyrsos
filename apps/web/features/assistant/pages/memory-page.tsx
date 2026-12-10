import type { Memory } from "@repo/contracts";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/features/auth/session";
import { Mascot } from "@/shared/ui/mascot";
import { forget } from "../actions";
import { memories } from "../repository";

/** What the llama remembers about me; each one can be forgotten. */
export async function MemoryPage() {
  if (!(await getSession())) redirect("/");
  const { facts, episodes } = await memories();
  return (
    <main className="flex flex-1 flex-col">
      <header className="flex flex-col gap-3 rounded-b-[26px] bg-primary px-4 pb-5 pt-3 text-white">
        <Link href="/chat" aria-label="Voltar" className="flex size-10 cursor-pointer items-center justify-center rounded-[14px] bg-white/15 hover:bg-white/25">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </Link>
        <div className="flex items-center gap-3">
          <Mascot priority={null} size={64} />
          <div>
            <h1 className="font-display text-2xl font-extrabold leading-tight">O que a Faísca lembra de você</h1>
            <span className="text-[13px] font-semibold opacity-90">Apague o que quiser. Eu esqueço na hora.</span>
          </div>
        </div>
      </header>
      <div className="flex flex-col gap-2.5 p-4">
        <h2 className="font-display text-lg font-extrabold">Fatos</h2>
        {facts.map((m) => (
          <Item key={m.id} memory={m} />
        ))}
        {facts.length === 0 && <p className="text-sm font-semibold text-muted">Nenhum fato ainda.</p>}
        <h2 className="mt-2 font-display text-lg font-extrabold">Episódios</h2>
        {episodes.map((m) => (
          <Item key={m.id} memory={m} date />
        ))}
        {episodes.length === 0 && <p className="text-sm font-semibold text-muted">Nenhuma conversa lembrada ainda.</p>}
      </div>
    </main>
  );
}

function Item({ memory, date }: { memory: Memory; date?: boolean }) {
  return (
    <form action={forget.bind(null, memory.id)} className="flex items-center gap-2 rounded-2xl bg-surface py-2.5 pl-3.5 pr-2 shadow-[0_2px_0_#eadfcc]">
      <span className="flex flex-1 flex-col">
        {date && <span className="text-xs font-extrabold text-[#8a4a12]">{new Date(memory.updatedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</span>}
        <span className="text-sm font-bold leading-snug">{memory.text}</span>
      </span>
      <button type="submit" aria-label="Apagar lembrança" className="flex size-11 cursor-pointer items-center justify-center rounded-xl hover:bg-[#fbe6e3]">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#D63A2A" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
        </svg>
      </button>
    </form>
  );
}
