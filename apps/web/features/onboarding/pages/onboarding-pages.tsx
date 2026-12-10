import type { Municipality } from "@repo/contracts";
import Image from "next/image";
import Form from "next/form";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSession } from "@/features/auth/session";
import { searchMunicipalities } from "@/features/fires/repository";
import { me } from "@/features/profile/repository";
import { InviteForms } from "@/features/teams/components/invite-forms";
import { NewTeamForm } from "@/features/teams/components/new-team-form";
import { getTeam, isCoordinator, myTeams } from "@/features/teams/repository";
import { finishOnboarding, recheckInvites, skipOnboarding } from "../actions";
import { IntentForm } from "../components/intent-form";
import { PasteInvite } from "../components/paste-invite";
import { ProfileStep } from "../components/profile-step";
import { Faisca, Steps, primaryCta, quietLink } from "../components/steps";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const shell = "flex flex-1 flex-col gap-4 p-4 pb-8";
const card = "flex flex-col gap-2.5 rounded-[18px] bg-surface p-3.5 shadow-[0_2px_0_#eadfcc]";
const teamParam = z.object({ equipe: z.uuid().optional().catch(undefined) });

async function signedIn() {
  if (!(await getSession())) redirect("/");
  return me();
}

function SkipLink() {
  return (
    <form action={skipOnboarding} className="self-center">
      <button type="submit" className={quietLink}>
        Agora não, só ver o mapa
      </button>
    </form>
  );
}

/** 1 of 4: coordinator or brigadista. */
export async function IntentPage() {
  const user = await signedIn();
  const first = user.name?.split(" ")[0];
  return (
    <main className={shell}>
      <Steps step={1} label="SEU JEITO DE USAR" />
      <Faisca>Oi{first ? `, ${first}` : ""}! Eu sou a Faísca. Como você vai usar o Fogo à Vista?</Faisca>
      <IntentForm initial={user.intent} />
      <SkipLink />
    </main>
  );
}

/** 2 of 4, coordinator: the team's municipality and name. */
export async function TeamStepPage({ searchParams }: { searchParams: SearchParams }) {
  await signedIn();
  const { s, municipality } = z.object({ s: z.string().trim().max(80).catch(""), municipality: z.coerce.number().int().optional().catch(undefined) }).parse(await searchParams);
  const options: Municipality[] = s.length >= 2 ? await searchMunicipalities(s) : [];
  return (
    <main className={shell}>
      <Steps step={2} label="SUA EQUIPE" back="/bem-vindo" />
      <h1 className="font-display text-2xl font-extrabold">Crie sua primeira equipe</h1>
      <Faisca>Você vai ser o coordenador. O mapa da equipe abre no município que ela cobre.</Faisca>
      <Form action="/bem-vindo/equipe" className="flex flex-col gap-1.5">
        <label htmlFor="mun" className="text-[13px] font-extrabold">
          Município que a brigada cobre
        </label>
        <div className="flex gap-2">
          <input id="mun" name="s" defaultValue={s} autoComplete="off" placeholder="Ex.: São Félix" className="h-11 min-w-0 flex-1 rounded-xl border-2 border-[#d5ccbd] bg-surface px-3 text-[15px] font-semibold outline-none focus:border-primary" />
          <button type="submit" className="h-11 cursor-pointer rounded-xl bg-sand px-4 text-sm font-extrabold hover:bg-line">
            Buscar
          </button>
        </div>
        <span className="text-[11px] font-semibold text-muted">A busca ignora acentos e erros de digitação.</span>
      </Form>
      {s.length >= 2 && options.length === 0 && <p className="text-sm text-muted">Nenhum município encontrado para “{s}”.</p>}
      <NewTeamForm options={options} selected={municipality} onboarding />
      <SkipLink />
    </main>
  );
}

/** 2 of 4, brigadista: an email invite already claimed, or a link to paste. */
export async function InviteStepPage() {
  const user = await signedIn();
  const [team] = await myTeams(); // reading my teams claims the invites for my Google email
  return (
    <main className={shell}>
      <Steps step={2} label="SUA EQUIPE" back="/bem-vindo" />
      <h1 className="font-display text-2xl font-extrabold">Entre na sua equipe</h1>
      <Faisca>A coordenação da brigada te convida. Vamos ver se já tem um convite para você.</Faisca>
      {team ? (
        <section className={card}>
          <h2 className="font-display text-lg font-extrabold">Você já está na {team.name}!</h2>
          <p className="text-sm font-semibold text-muted">
            {team.municipality.name} · {team.municipality.uf}
          </p>
          <Link href={`/bem-vindo/perfil?equipe=${team.id}`} className={primaryCta}>
            Continuar
          </Link>
        </section>
      ) : (
        <>
          {!user.guest && (
            <section className={card}>
              <h2 className="font-display text-lg font-extrabold">Convidaram seu e-mail?</h2>
              <p className="text-sm font-semibold text-muted">
                Ainda não há convite para <b className="text-ink">{user.email}</b>. Peça à coordenação para pré-cadastrar esse e-mail e verifique de novo.
              </p>
              <form action={recheckInvites}>
                <button type="submit" className="h-11 w-full cursor-pointer rounded-xl border-2 border-primary bg-surface text-sm font-extrabold text-primary-dark hover:bg-sand">
                  Verificar de novo
                </button>
              </form>
            </section>
          )}
          <section className={card}>
            <h2 className="font-display text-lg font-extrabold">Recebeu um link?</h2>
            <PasteInvite />
          </section>
        </>
      )}
      <SkipLink />
    </main>
  );
}

/** 3 of 4: how the team sees me. */
export async function ProfileStepPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await signedIn();
  const { equipe } = teamParam.parse(await searchParams);
  return (
    <main className={shell}>
      <Steps step={3} label="COMO A EQUIPE TE VÊ" back={user.intent === "brigadista" ? "/bem-vindo/convite" : "/bem-vindo/equipe"} />
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="font-display text-2xl font-extrabold">Como a equipe vai te ver?</h1>
        <span className="text-xs font-semibold text-muted">Aparece na lista da equipe e nos despachos.</span>
      </div>
      <ProfileStep me={user} teamId={equipe} />
      <Link href={`/bem-vindo/pronto${equipe ? `?equipe=${equipe}` : ""}`} className={quietLink}>
        Pular, fica a foto do Google
      </Link>
    </main>
  );
}

/** 4 of 4: the coordinator invites the team; the brigadista learns where dispatches show up. */
export async function DonePage({ searchParams }: { searchParams: SearchParams }) {
  await signedIn();
  const { equipe } = teamParam.parse(await searchParams);
  const team = equipe ? await getTeam(equipe) : null;
  const coordinator = team ? isCoordinator(team) : false;
  return (
    <main className={shell}>
      <Steps step={4} label="PRONTO" />
      <div className="flex flex-col items-center gap-1.5 text-center">
        <Image src="/brand/faisca-cabeca.png" alt="" width={72} height={72} className="size-[72px] rounded-full border-4 border-surface object-cover shadow-[0_0_0_6px_rgba(76,154,76,.25)]" />
        <h1 className="font-display text-2xl font-extrabold">{team ? (coordinator ? `${team.name} está pronta!` : `Você está na ${team.name}!`) : "Tudo pronto!"}</h1>
        {team && (
          <span className="text-xs font-semibold text-muted">
            {team.municipality.name} · {team.municipality.uf} · {coordinator ? "você é o coordenador" : "brigadista"}
          </span>
        )}
      </div>
      {team && coordinator && <InviteForms teamId={team.id} teamName={team.name} />}
      {team && !coordinator && (
        <section className={card}>
          <p className="flex items-center gap-2.5 text-sm font-semibold">
            <Image src="/brand/truck.png" alt="" width={44} height={21} className="h-auto w-11 shrink-0" />
            Quando a coordenação te despachar, aparece em <b>Despachos</b> com um número.
          </p>
          <p className="flex items-center gap-2.5 text-sm font-semibold">
            <Image src="/brand/pin.png" alt="" width={44} height={44} className="size-11 shrink-0 object-contain" />
            Sua posição só é compartilhada enquanto um despacho seu está aberto.
          </p>
        </section>
      )}
      <form action={finishOnboarding.bind(null, team?.id)}>
        <button type="submit" className={primaryCta}>
          {team ? (coordinator ? "Ir para o mapa da equipe" : "Ver o mapa da equipe") : "Ver o mapa"}
        </button>
      </form>
    </main>
  );
}
