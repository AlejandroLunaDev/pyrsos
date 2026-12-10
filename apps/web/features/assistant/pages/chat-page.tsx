import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSession } from "@/features/auth/session";
import { myTeams } from "@/features/teams/repository";
import { Mascot } from "@/shared/ui/mascot";
import { Chat } from "../components/chat";
import { conversationMessages, conversations } from "../repository";

const query = z.object({ c: z.uuid().optional().catch(undefined), equipe: z.uuid().optional().catch(undefined) });

/** The Faísca tab: the team's context when it came from one (else my first team), and the recent conversations. */
export async function ChatPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await getSession())) redirect("/");
  const { c, equipe } = query.parse(await searchParams);
  const [teams, history, recent] = await Promise.all([myTeams(), c ? conversationMessages(c) : null, c ? [] : conversations()]);
  const team = teams.find((t) => t.id === equipe) ?? teams[0];
  const back = team ? `/equipes/${team.id}` : "/";
  return (
    <main className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-2.5 border-b border-line bg-surface px-4 py-2.5">
        <Link href={back} aria-label="Voltar ao mapa" className="flex size-9 cursor-pointer items-center justify-center rounded-xl hover:bg-sand">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#26221C" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </Link>
        <Mascot priority={null} size={44} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl font-extrabold leading-tight">Faísca</h1>
          <span className="block truncate text-[11px] font-bold text-muted">Só respondo com dados reais{team ? ` · ${team.name}` : ""}</span>
        </div>
        {c ? (
          <Link href={`/chat${team ? `?equipe=${team.id}` : ""}`} className="cursor-pointer rounded-xl border-2 border-primary px-2.5 py-1 text-xs font-extrabold text-primary-dark hover:bg-sand">
            Nova
          </Link>
        ) : (
          <Link href="/memoria" className="cursor-pointer rounded-xl border-2 border-primary px-2.5 py-1 text-xs font-extrabold text-primary-dark hover:bg-sand">
            O que lembro
          </Link>
        )}
      </header>
      {recent.length > 0 && (
        <nav aria-label="Conversas recentes" className="flex flex-col gap-1 px-4 pt-3">
          <span className="text-[11px] font-extrabold uppercase text-muted">Conversas recentes</span>
          {recent.slice(0, 5).map((r) => (
            <Link key={r.id} href={`/chat?c=${r.id}${r.teamId ? `&equipe=${r.teamId}` : ""}`} className="cursor-pointer truncate rounded-xl bg-surface px-3 py-2 text-sm font-bold hover:bg-sand">
              {r.title}
            </Link>
          ))}
        </nav>
      )}
      {/* key: a different conversation starts a fresh client state. */}
      <Chat key={c ?? "new"} conversationId={history ? c : undefined} teamId={team?.id} history={history ?? []} />
    </main>
  );
}
