import type { DispatchStatus, NotificationKind } from '@repo/contracts';

/** Facts each module sends; the catalog turns them into the pt-BR text, so the wording lives in one place. */
export type NotificationEvent =
  | { kind: 'dispatch_created'; dispatchId: string; municipality: string | null; by: string | null }
  | { kind: 'dispatch_status'; dispatchId: string; status: DispatchStatus; by: string | null }
  | { kind: 'dispatch_destination'; dispatchId: string; by: string | null }
  | { kind: 'dispatch_message'; dispatchId: string; by: string | null; text: string }
  | { kind: 'alert_created'; alertId: string; teamName: string; high: number }
  | { kind: 'member_joined'; teamId: string; teamName: string; name: string | null };

const STATUS: Record<DispatchStatus, string> = {
  enviado: 'enviado',
  a_caminho: 'a caminho',
  no_local: 'no local',
  concluido: 'concluído',
  falso_alarme: 'falso alarme',
};

const who = (name: string | null) => name ?? 'Alguém';

export function render(e: NotificationEvent): {
  kind: NotificationKind;
  title: string;
  body: string;
  data: Record<string, string>;
} {
  switch (e.kind) {
    case 'dispatch_created':
      return {
        kind: e.kind,
        title: 'Você foi enviado a um foco',
        body: `${who(e.by)} enviou você${e.municipality ? ` a um foco em ${e.municipality}` : ''}. Abra para ver o local.`,
        data: { dispatchId: e.dispatchId },
      };
    case 'dispatch_status':
      return {
        kind: e.kind,
        title: `Despacho ${STATUS[e.status]}`,
        body: `${who(e.by)} marcou o despacho como ${STATUS[e.status]}.`,
        data: { dispatchId: e.dispatchId, status: e.status },
      };
    case 'dispatch_destination':
      return {
        kind: e.kind,
        title: 'Destino alterado',
        body: `${who(e.by)} mudou o destino do despacho. Abra para ver o novo local.`,
        data: { dispatchId: e.dispatchId },
      };
    case 'dispatch_message':
      return {
        kind: e.kind,
        title: `Mensagem de ${who(e.by)}`,
        body: e.text.length > 140 ? `${e.text.slice(0, 137)}...` : e.text,
        data: { dispatchId: e.dispatchId },
      };
    case 'alert_created':
      return {
        kind: e.kind,
        title: `Alerta da ${e.teamName}`,
        body: e.high > 0 ? `${e.high} focos de alta prioridade. Abra o aviso.` : 'Novo aviso da equipe. Abra para ver.',
        data: { alertId: e.alertId },
      };
    case 'member_joined':
      return {
        kind: e.kind,
        title: 'Novo membro na equipe',
        body: `${who(e.name)} entrou na ${e.teamName}.`,
        data: { teamId: e.teamId },
      };
  }
}
