import Image from "next/image";
import Link from "next/link";
import { GuestButton, SignInButton } from "./auth-buttons";

/** The signed-out home, and the invite link's sign-in (`next`: the link to come back to). */
export function Entry({ next }: { next?: string }) {
  return (
    <main className="flex flex-1 flex-col gap-4 p-5">
      <div className="flex items-center gap-2">
        <Image src="/brand/logo-simbolo.svg" alt="" width={32} height={32} />
        <span className="font-display text-lg font-extrabold">Fogo à Vista</span>
      </div>
      {next && (
        <div role="status" className="flex items-center gap-2 rounded-2xl bg-primary px-3 py-2.5 text-sm font-semibold text-white">
          <Image src="/brand/faisca-cabeca.png" alt="" width={32} height={32} className="size-8 rounded-full object-cover" />
          <span>
            Você abriu um <b>convite para uma brigada</b>. Entre e eu te levo de volta para aceitar.
          </span>
        </div>
      )}
      <div className="relative mx-auto mt-2 flex size-52 items-end justify-center">
        <span className="absolute inset-4 rounded-full bg-baixa/15 shadow-[0_0_0_14px_rgba(76,154,76,.08)]" aria-hidden="true" />
        <Image src="/brand/faisca-corpo.png" alt="Faísca, a lhama brigadista" width={200} height={200} className="relative h-52 w-auto object-contain" priority />
      </div>
      <div className="text-center">
        <h1 className="font-display text-[26px] font-extrabold leading-tight">Focos de incêndio perto da sua brigada</h1>
        <p className="mt-1.5 text-sm font-semibold text-muted">Alertas do INPE com a prioridade explicada, despacho para a equipe e aviso no WhatsApp.</p>
      </div>
      <div className="mt-auto flex flex-col gap-2">
        <SignInButton next={next} />
        <GuestButton next={next} />
        <p className="text-center text-xs font-semibold text-muted">Convidado vê o mapa e entra por link de convite. Convite por e-mail e bases salvas pedem Google.</p>
        <Link href="/municipios" className="cursor-pointer self-center text-sm font-extrabold text-primary hover:text-primary-dark">
          Só buscar um município
        </Link>
      </div>
    </main>
  );
}
