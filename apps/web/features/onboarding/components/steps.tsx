import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

/** "PASSO 2 DE 4 · SUA EQUIPE", four bars, and a back arrow when there is somewhere to go back to. */
export function Steps({ step, label, back }: { step: number; label: string; back?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      {back && (
        <Link href={back} aria-label="Voltar" className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-surface shadow-[0_2px_0_#eadfcc] hover:bg-sand">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#26221C" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </Link>
      )}
      <div className="flex flex-1 flex-col gap-1">
        <div className="grid grid-cols-4 gap-1" aria-hidden="true">
          {[1, 2, 3, 4].map((n) => (
            <span key={n} className={`h-1.5 rounded-full ${n <= step ? "bg-primary" : "bg-[#d5ccbd]"}`} />
          ))}
        </div>
        <span className="text-[11px] font-extrabold text-muted">
          PASSO {step} DE 4 · {label}
        </span>
      </div>
    </div>
  );
}

/** Faísca speaking, in a bubble. */
export function Faisca({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-end gap-2">
      <Image src="/brand/faisca-cabeca.png" alt="" width={44} height={44} className="size-11 shrink-0 rounded-full border-[3px] border-surface object-cover shadow-[0_0_0_3px_rgba(76,154,76,.35)]" />
      <p className="rounded-[14px_14px_14px_4px] bg-surface px-3 py-2 text-sm font-bold leading-snug shadow-[0_2px_0_#eadfcc]">{children}</p>
    </div>
  );
}

export const primaryCta = "flex h-12 w-full cursor-pointer items-center justify-center rounded-2xl bg-primary text-[15px] font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark disabled:opacity-60";
export const quietLink = "cursor-pointer self-center text-sm font-extrabold text-primary hover:text-primary-dark";
