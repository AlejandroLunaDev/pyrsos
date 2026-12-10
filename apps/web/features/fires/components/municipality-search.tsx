"use client";

import Form from "next/form";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useTransition } from "react";

/** Search as you type: the query goes to the URL (`s`), and the page's server read answers the list. */
export function MunicipalitySearch({ label, placeholder = "Ex.: São Félix" }: { label: string; placeholder?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <Form action={pathname} className="flex flex-col gap-1.5">
      <label htmlFor="mun" className="text-[13px] font-extrabold">
        {label}
      </label>
      <div className="relative">
        <input
          id="mun"
          name="s"
          type="search"
          defaultValue={params.get("s") ?? ""}
          autoComplete="off"
          placeholder={placeholder}
          onChange={(e) => {
            const s = e.target.value.trim();
            clearTimeout(timer.current);
            timer.current = setTimeout(() => start(() => router.replace(s ? `${pathname}?s=${encodeURIComponent(s)}` : pathname, { scroll: false })), 250);
          }}
          className="h-11 w-full rounded-xl border-2 border-[#d5ccbd] bg-surface px-3 pr-24 text-[15px] font-semibold outline-none focus:border-primary"
        />
        {pending && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted">Buscando…</span>}
      </div>
      <span className="text-[11px] font-semibold text-muted">A busca ignora acentos e erros de digitação.</span>
    </Form>
  );
}
