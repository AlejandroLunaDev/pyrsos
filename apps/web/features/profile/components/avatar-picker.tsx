"use client";

import type { AvatarId } from "@repo/contracts";
import Image from "next/image";
import { useState } from "react";
import { AVATARS, Llama, initials } from "@/shared/ui/avatar";

/** Nine circles: the Google photo (or initials), then the eight llamas. Posts `avatar` ("" = Google photo). */
export function AvatarPicker({ value, pictureUrl, name }: { value: AvatarId | null; pictureUrl: string | null; name: string | null }) {
  const [picked, setPicked] = useState<string>(value ?? "");
  const ring = (on: boolean) => `flex size-11 cursor-pointer items-center justify-center rounded-full border-[3px] ${on ? "border-primary" : "border-transparent hover:border-line"}`;
  return (
    <div className="flex flex-col gap-1.5">
      <input type="hidden" name="avatar" value={picked} />
      <span className="text-[13px] font-extrabold">Seu avatar</span>
      <div role="radiogroup" aria-label="Avatar" className="flex flex-wrap gap-1">
        <button type="button" role="radio" aria-checked={picked === ""} aria-label="Foto do Google" onClick={() => setPicked("")} className={ring(picked === "")}>
          {pictureUrl ? (
            <Image src={pictureUrl} alt="" width={36} height={36} unoptimized className="size-9 rounded-full object-cover" />
          ) : (
            <span className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-white">{initials(name)}</span>
          )}
        </button>
        {AVATARS.map((id, i) => (
          <button key={id} type="button" role="radio" aria-checked={picked === id} aria-label={`Lhama ${i + 1}`} onClick={() => setPicked(id)} className={ring(picked === id)}>
            <Llama id={id} size={36} />
          </button>
        ))}
      </div>
      <span className="text-[11px] font-semibold text-muted">Primeiro círculo: sua foto do Google. Sem foto, a lhama 1.</span>
    </div>
  );
}
