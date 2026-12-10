"use server";

import type { Dispatch, DispatchStatus } from "@repo/contracts";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ApiError, api } from "@/shared/api";

type FormState = { error?: string } | undefined;

const MESSAGES: Record<string, string> = {
  not_team_coordinator: "Só a coordenação pode fazer isso.",
  assignee_not_brigadista: "Escolha só brigadistas da equipe.",
  invalid_status_transition: "Esse passo não vale agora. Atualize a tela.",
  fire_not_found: "Esse foco não existe mais.",
  dispatch_not_found: "Despacho não encontrado.",
  no_open_dispatch: "Você não tem despacho aberto.",
  validation_failed: "Confira os dados.",
};

function message(error: unknown): string {
  if (error instanceof ApiError) return MESSAGES[error.code] ?? "Não foi possível agora. Tente de novo.";
  throw error;
}

const createInput = z.object({ assignees: z.array(z.uuid()).min(1, "Escolha pelo menos uma pessoa.").max(20) });

// A fire's id, or a place the assistant proposed (bound arguments come from the browser: validated like any input).
const destination = z.union([z.string().min(1).max(200), z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) })]);

export async function createDispatch(teamId: string, to: string | { lat: number; lon: number }, _: FormState, form: FormData): Promise<FormState> {
  const input = createInput.safeParse({ assignees: form.getAll("assignees") });
  if (!input.success) return { error: input.error.issues[0]?.message };
  const target = destination.safeParse(to);
  if (!target.success) return { error: MESSAGES.validation_failed };
  const where = typeof target.data === "string" ? { fireId: target.data } : { lat: target.data.lat, lon: target.data.lon };
  let dispatch: Dispatch;
  try {
    dispatch = await api<Dispatch>(`/teams/${encodeURIComponent(teamId)}/dispatches`, { method: "POST", body: { ...where, assignees: input.data.assignees } });
  } catch (error) {
    return { error: message(error) };
  }
  redirect(`/equipes/${dispatch.teamId}/despachos/${dispatch.id}`);
}

const status = z.enum(["enviado", "a_caminho", "no_local", "concluido", "falso_alarme"]);

export async function updateStatus(dispatchId: string, next: DispatchStatus): Promise<FormState> {
  const parsed = status.safeParse(next);
  if (!parsed.success) return { error: MESSAGES.validation_failed };
  try {
    await api(`/dispatches/${encodeURIComponent(dispatchId)}/status`, { method: "PATCH", body: { status: parsed.data } });
  } catch (error) {
    return { error: message(error) };
  }
  refresh();
  return {};
}

const body = z.string().trim().min(1, "Escreva a instrução.").max(500, "Até 500 caracteres.");

export async function sendMessage(dispatchId: string, _: FormState, form: FormData): Promise<FormState> {
  const parsed = body.safeParse(form.get("body"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  try {
    await api(`/dispatches/${encodeURIComponent(dispatchId)}/messages`, { method: "POST", body: { body: parsed.data } });
  } catch (error) {
    return { error: message(error) };
  }
  refresh();
  return {};
}

// Rounded to 4 decimals (~10 m) before it leaves this server; the API keeps only the last one, only while a dispatch is open.
const location = z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180), accuracy: z.number().min(0).max(100_000).optional() });

export async function reportLocation(input: { lat: number; lon: number; accuracy?: number }): Promise<void> {
  const parsed = location.safeParse(input);
  if (!parsed.success) return;
  const round = (v: number) => Math.round(v * 1e4) / 1e4;
  await api("/me/location", { method: "PUT", body: { lat: round(parsed.data.lat), lon: round(parsed.data.lon), accuracy: parsed.data.accuracy && Math.round(parsed.data.accuracy) } }).catch((error) => {
    if (!(error instanceof ApiError)) throw error; // no open dispatch any more: nothing to share
  });
}
