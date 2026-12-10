import { PushButton } from "@/features/notifications/components/push-button";
import Link from "next/link";
import { signOut } from "@/features/auth/actions";
import { GuestButton, SignInButton } from "@/features/auth/components/auth-buttons";
import { getSession } from "@/features/auth/session";
import { myTeams } from "@/features/teams/repository";
import { Avatar } from "@/shared/ui/avatar";
import { removeBase, signOutEverywhere } from "../actions";
import { DeleteAccountButton, LeaveTeamButton, NewBaseForm } from "../components/account-buttons";
import { ProfileForm } from "../components/profile-form";
import { me, myBases } from "../repository";

const card = "flex flex-col gap-2.5 rounded-[18px] bg-surface p-3.5 shadow-[0_2px_0_#eadfcc]";
const quiet = "h-11 cursor-pointer rounded-xl border-2 border-[#d5ccbd] bg-surface text-sm font-extrabold hover:bg-sand";

/** Profile: my data, bases, teams and session. Replaces the old /me. */
export async function ProfilePage() {
  if (!(await getSession())) {
    return (
      <main className="flex flex-1 flex-col gap-3 p-4">
        <h1 className="font-display text-2xl font-extrabold">Perfil</h1>
        <SignInButton />
        <GuestButton />
      </main>
    );
  }
  const [user, bases, teams] = await Promise.all([me(), myBases(), myTeams()]);
  return (
    <main className="flex flex-1 flex-col gap-3 p-4 pb-8">
      <div className="flex items-center gap-2">
        <Link href="/" aria-label="Voltar" className="flex size-9 cursor-pointer items-center justify-center rounded-xl bg-surface shadow-[0_2px_0_#eadfcc] hover:bg-sand">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#26221C" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </Link>
        <h1 className="font-display text-2xl font-extrabold">Perfil</h1>
      </div>

      <div className="flex items-center gap-3">
        <Avatar person={user} size={56} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-display text-lg font-extrabold leading-tight">{user.name ?? "Convidado"}</span>
          <span className="truncate text-xs font-semibold text-muted">{user.guest ? "Convidado" : `${user.email} · Google`}</span>
          {user.intent && (
            <span className="mt-0.5 self-start rounded-lg bg-sand px-2 py-0.5 text-[11px] font-extrabold">{user.intent === "coordenador" ? "Coordeno uma brigada" : "Sou brigadista"}</span>
          )}
        </div>
      </div>

      {user.guest && (
        <section className="flex flex-col gap-2 rounded-[18px] bg-[#f3e6d6] p-3.5">
          <p className="text-sm font-bold text-[#7a4513]">Você está como convidado. Entre com Google para salvar suas bases e receber convites por e-mail. Suas equipes continuam.</p>
          <SignInButton />
        </section>
      )}

      <section aria-labelledby="dados" className={card}>
        <h2 id="dados" className="font-display text-lg font-extrabold">
          Seus dados
        </h2>
        <ProfileForm me={user} />
        <div className="flex items-center justify-between gap-2 border-t border-line pt-2.5 text-sm">
          <span className="flex flex-col">
            <span className="text-[13px] font-extrabold">Município de casa</span>
            <span className="text-xs font-semibold text-muted">{user.homeMunicipality ? `${user.homeMunicipality.name} · ${user.homeMunicipality.uf}` : "Nenhum: o mapa abre onde há mais focos"}</span>
          </span>
          <Link href="/me/municipio" className="cursor-pointer rounded-lg px-2 py-1 text-xs font-extrabold text-primary hover:bg-sand">
            Trocar
          </Link>
        </div>
      </section>

      <section aria-labelledby="bases" className={card}>
        <h2 id="bases" className="font-display text-lg font-extrabold">
          Minhas bases
        </h2>
        <p className="text-xs font-semibold text-muted">Uso a base para medir distâncias nos avisos (“a 34 km da base”). Até 10.</p>
        {bases.map((b) => (
          <form key={b.id} action={removeBase.bind(null, b.id)} className="flex items-center gap-2 text-sm font-bold">
            <span className="size-3 shrink-0 rounded-sm bg-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{b.name}</span>
            <button type="submit" aria-label={`Remover ${b.name}`} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-extrabold text-[#7a4513] hover:bg-sand">
              Remover
            </button>
          </form>
        ))}
        {bases.length < 10 && <NewBaseForm />}
      </section>

      <section aria-labelledby="equipes" className={card}>
        <div className="flex items-center justify-between">
          <h2 id="equipes" className="font-display text-lg font-extrabold">
            Minhas equipes
          </h2>
          <Link href="/equipes/nova" className="cursor-pointer text-xs font-extrabold text-primary hover:text-primary-dark">
            + Nova equipe
          </Link>
        </div>
        {teams.length === 0 && <p className="text-sm text-muted">Nenhuma ainda.</p>}
        {teams.map((t) => (
          <div key={t.id} className="flex items-center gap-2">
            <Link href={`/equipes/${t.id}`} className="flex min-w-0 flex-1 cursor-pointer flex-col hover:opacity-80">
              <b className="truncate text-sm">{t.name}</b>
              <span className="truncate text-xs font-semibold text-muted">
                {t.municipality.name} · {t.memberCount} {t.memberCount === 1 ? "membro" : "membros"}
              </span>
            </Link>
            <span className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${t.roles.includes("coordenador") ? "bg-primary text-white" : "bg-sand"}`}>
              {t.roles.includes("coordenador") ? "Coordenador" : "Brigadista"}
            </span>
            <LeaveTeamButton teamId={t.id} userId={user.id} />
          </div>
        ))}
      </section>

      <section aria-labelledby="avisos" className={card}>
        <h2 id="avisos" className="font-display text-lg font-extrabold">
          Notificações
        </h2>
        <p className="text-xs font-semibold text-muted">Receba despachos e avisos mesmo com o app fechado.</p>
        <PushButton />
      </section>

      <section aria-labelledby="sessao" className={card}>
        <h2 id="sessao" className="font-display text-lg font-extrabold">
          Sessão
        </h2>
        <form action={signOut}>
          <button type="submit" className={`w-full ${quiet}`}>
            Sair
          </button>
        </form>
        <form action={signOutEverywhere}>
          <button type="submit" className={`w-full ${quiet}`}>
            Sair de todos os aparelhos
          </button>
        </form>
        <DeleteAccountButton />
        <span className="text-[11px] font-semibold text-muted">Se você é o único coordenador de uma equipe com mais gente, passe o papel antes.</span>
      </section>
    </main>
  );
}
