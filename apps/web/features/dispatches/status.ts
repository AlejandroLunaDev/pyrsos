import type { DispatchStatus } from "@repo/contracts";

export const STATUS_LABEL: Record<DispatchStatus, string> = {
  enviado: "Enviado",
  a_caminho: "A caminho",
  no_local: "No local",
  concluido: "Concluído",
  falso_alarme: "Falso alarme",
};

/** The assignee's one big button: what comes next and how it reads. */
export const NEXT_STEP: Partial<Record<DispatchStatus, { status: DispatchStatus; label: string }>> = {
  enviado: { status: "a_caminho", label: "Estou a caminho" },
  a_caminho: { status: "no_local", label: "Cheguei no local" },
  no_local: { status: "concluido", label: "Fogo controlado" },
};

export const isOpen = (status: DispatchStatus) => status !== "concluido" && status !== "falso_alarme";

/** "há 3 min" from an ISO time. */
export function ago(iso: string, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `há ${hours} h` : `há ${Math.floor(hours / 24)} d`;
}

/** "21:34" in the phone's clock. */
export function clock(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}
