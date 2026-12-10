import type { Alert } from "@repo/contracts";

/** WhatsApp's share link: the API's ready message plus the public page. */
export function whatsappLink(alert: Pick<Alert, "id" | "message">, origin: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${alert.message}\n${origin}/aviso/${alert.id}`)}`;
}
