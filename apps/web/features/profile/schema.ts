import { z } from "zod";
import { AVATARS } from "@/shared/ui/avatar";

const blankToNull = (v: unknown) => (v === "" || v === null ? null : v);

/** The profile form: blank avatar is the Google photo, blank phone or intent clears it. */
export const profileInput = z.object({
  name: z.string().trim().min(1, "Escreva seu nome.").max(60),
  avatar: z.preprocess(blankToNull, z.enum(AVATARS as [string, ...string[]]).nullable()),
  phone: z.preprocess(blankToNull, z.string().trim().max(30).nullable()),
  intent: z.preprocess(blankToNull, z.enum(["coordenador", "brigadista"]).nullable()),
});

export const baseInput = z.object({
  name: z.string().trim().min(1, "Dê um nome à base.").max(60),
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

export type FormState = { error?: string; ok?: string } | undefined;
