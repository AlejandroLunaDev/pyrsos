"use client";

import { useRef, useState, type ReactNode } from "react";

/**
 * The map's bottom sheet: `peek` always shows; `children` opens when the handle is tapped or dragged up, and closes when
 * it is dragged down. `above` rides on the sheet's top edge (the mascot).
 */
export function Sheet({ peek, children, above, label, className = "" }: { peek: ReactNode; children?: ReactNode; above?: ReactNode; label: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const start = useRef<number | null>(null);
  return (
    <section aria-label={label} className={`absolute inset-x-0 z-10 flex flex-col rounded-t-[22px] bg-bg px-3.5 pb-3 shadow-[0_-6px_20px_rgba(38,34,28,.14)] ${className}`}>
      {above && <div className="absolute bottom-full left-3 mb-2">{above}</div>}
      {children && (
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "Recolher painel" : "Expandir painel"}
          onPointerDown={(e) => (start.current = e.clientY)}
          onPointerUp={(e) => {
            const dy = e.clientY - (start.current ?? e.clientY);
            start.current = null;
            setOpen((o) => (Math.abs(dy) > 20 ? dy < 0 : !o));
          }}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen((o) => !o))}
          className="flex h-5 w-full shrink-0 cursor-grab touch-none items-center justify-center"
        >
          <span className="h-1 w-9 rounded-full bg-[#d5ccbd]" aria-hidden="true" />
        </button>
      )}
      <div className="flex flex-col gap-2">{peek}</div>
      {children && (
        <div className={`grid transition-[grid-template-rows] duration-200 ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
          <div className="flex min-h-0 flex-col gap-2 overflow-hidden" inert={!open}>
            <div className="h-0" />
            {children}
          </div>
        </div>
      )}
    </section>
  );
}
