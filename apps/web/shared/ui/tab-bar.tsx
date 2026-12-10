"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";

const icon = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, "aria-hidden": true } as const;

/**
 * The bottom navigation: Mapa, Focos, Despachos, Faísca, Equipe. Inside a team (/equipes/[id]) every tab is the team's;
 * on a municipality without a team (/municipios/[id]) Mapa and Focos are that municipality's and the rest lead to teams.
 */
export function TabBar({ openDispatches = 0 }: { openDispatches?: number }) {
  const pathname = usePathname();
  const { id } = useParams<{ id: string }>();
  const team = pathname.startsWith("/equipes/");
  const base = team ? `/equipes/${id}` : `/municipios/${id}`;
  const tabs = [
    { href: base, label: "Mapa", exact: true, svg: <svg {...icon} strokeLinejoin="round"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z" /><path d="M9 3v15M15 6v15" /></svg> },
    { href: `${base}/focos`, label: "Focos", svg: <svg {...icon} strokeLinecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg> },
    { href: team ? `${base}/despachos` : "/equipes", label: "Despachos", svg: <svg {...icon} strokeLinejoin="round"><path d="M2 16V8h11v8M13 11h5l3 3v2" /><circle cx="6" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></svg> },
    { href: team ? `/chat?equipe=${id}` : "/chat", label: "Faísca", svg: <svg {...icon} strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z" /></svg> },
    { href: team ? `${base}/equipe` : "/equipes", label: "Equipe", svg: <svg {...icon} strokeLinecap="round"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.8 3.1 2.6 3.5 5.2" /></svg> },
  ];
  return (
    <nav aria-label="Principal" className="fixed bottom-0 left-1/2 z-20 grid h-14 w-full max-w-[440px] -translate-x-1/2 grid-cols-5 items-center border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      {tabs.map((tab) => {
        const [path = tab.href] = tab.href.split("?");
        const active = tab.exact ? pathname === path : pathname.startsWith(path) && path !== "/equipes";
        return (
          <Link
            key={tab.label}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`flex cursor-pointer flex-col items-center gap-0.5 text-[10px] hover:text-primary-dark ${active ? "font-extrabold text-primary" : "font-bold text-muted"}`}
          >
            <span className="relative">
              {tab.svg}
              {tab.label === "Despachos" && openDispatches > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-terra px-1 text-[10px] font-extrabold text-white">{openDispatches}</span>
              )}
            </span>
            {tab.label === "Despachos" && openDispatches > 0 ? <span className="sr-only">{openDispatches} abertos</span> : null}
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
