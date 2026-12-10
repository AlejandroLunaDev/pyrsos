import type { FirePriority } from "@repo/contracts";
import Image from "next/image";

// shortcut: flat PNGs cut from Alejandro's references, replace with the Blender renders under the same file names.
const MOODS = {
  alta: { src: "/brand/faisca-alerta.png", alt: "Faísca preocupada", halo: "214,58,42" },
  media: { src: "/brand/faisca-atenta.png", alt: "Faísca atenta", halo: "232,160,32" },
  baixa: { src: "/brand/faisca-calma.png", alt: "Faísca tranquila", halo: "76,154,76" },
} as const;

/** Faísca with a halo that follows the highest priority in sight; calm and green when there is none. */
export function Mascot({ priority, size = 56 }: { priority: FirePriority | null; size?: number }) {
  const mood = MOODS[priority ?? "baixa"];
  return (
    <span
      className="block shrink-0 overflow-hidden rounded-full border-[3px] border-surface"
      style={{
        width: size,
        height: size,
        boxShadow: `0 0 0 5px rgba(${mood.halo},.35), 0 0 28px 6px rgba(${mood.halo},.45)`,
      }}
    >
      <Image src={mood.src} alt={mood.alt} width={size} height={size} className="size-full object-cover object-[50%_20%]" />
    </span>
  );
}
