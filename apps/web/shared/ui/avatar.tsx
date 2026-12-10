import type { AvatarId } from "@repo/contracts";
import Image from "next/image";

export const AVATARS: AvatarId[] = ["llama-1", "llama-2", "llama-3", "llama-4", "llama-5", "llama-6", "llama-7", "llama-8"];

type Person = { name: string | null; avatar: AvatarId | null; pictureUrl: string | null };

/** The chosen llama; else the Google photo; else llama 1. */
export function Avatar({ person, size = 40 }: { person: Person; size?: number }) {
  const box = { width: size, height: size };
  if (!person.avatar && person.pictureUrl) {
    return <Image src={person.pictureUrl} alt="" width={size} height={size} unoptimized className="shrink-0 rounded-full object-cover" style={box} />;
  }
  return <Llama id={person.avatar ?? "llama-1"} size={size} />;
}

// The designer's palette: the circle's color lives in CSS, the renders have transparent backgrounds.
const BACKGROUND = ["#e7efe3", "#f3e6d6", "#e3ecf4", "#f6e7c8", "#efe6f0", "#e7efe3", "#f3e6d6", "#e3ecf4"];

export function Llama({ id, size = 40 }: { id: AvatarId; size?: number }) {
  const n = Number(id.split("-")[1]);
  return (
    <span className="block shrink-0 overflow-hidden rounded-full" style={{ width: size, height: size, background: BACKGROUND[n - 1] }}>
      <Image src={`/brand/avatars/${id}.png`} alt="" width={size} height={size} className="size-full object-cover" />
    </span>
  );
}

/** "Carla Santos" → "CS". */
export function initials(name: string | null) {
  return (name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}
