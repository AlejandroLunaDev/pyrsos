"use client";

import type { Me } from "@repo/contracts";
import { AvatarPicker } from "@/features/profile/components/avatar-picker";
import { saveOnboardingProfile } from "../actions";
import { primaryCta } from "./steps";

export function ProfileStep({ me, teamId }: { me: Me; teamId?: string }) {
  return (
    <form action={saveOnboardingProfile.bind(null, teamId)} className="flex flex-col gap-3 rounded-[18px] bg-surface p-3.5 shadow-[0_2px_0_#eadfcc]">
      <label htmlFor="on" className="text-[13px] font-extrabold">
        Seu nome
      </label>
      <input id="on" name="name" required maxLength={60} defaultValue={me.name ?? ""} className="h-11 rounded-xl border-2 border-[#d5ccbd] bg-surface px-3 text-[15px] font-semibold outline-none focus:border-primary" />
      <AvatarPicker value={me.avatar} pictureUrl={me.pictureUrl} name={me.name} />
      <button type="submit" className={primaryCta}>
        Continuar
      </button>
    </form>
  );
}
