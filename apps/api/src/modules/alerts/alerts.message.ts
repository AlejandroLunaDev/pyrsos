import type {
  Fire,
  FirePeriod,
  FirePriority,
  FiresPage,
  Municipality,
} from '@repo/contracts';

const PERIOD: Record<FirePeriod, string> = {
  '24h': 'nas últimas 24 h',
  '48h': 'nas últimas 48 h',
  '7d': 'nos últimos 7 dias',
};
const PRIORITY: Record<FirePriority, string> = {
  alta: 'ALTA',
  media: 'média',
  baixa: 'baixa',
};
const LISTED = 3;

/**
 * The WhatsApp text of an alert, in Portuguese, built from the numbers only (no model): it must be right every time.
 * The web appends the /aviso link.
 */
export function alertMessage(a: {
  municipality: Pick<Municipality, 'name' | 'uf'>;
  period: FirePeriod;
  summary: FiresPage['summary'];
  fires: Fire[];
  baseName: string | null;
}): string {
  const { summary } = a;
  const lines = [`🔥 Alerta Pyrsos: ${a.municipality.name} (${a.municipality.uf})`];
  if (summary.total === 0) {
    lines.push(`Nenhum foco de calor detectado ${PERIOD[a.period]}.`);
  } else {
    lines.push(
      summary.alta > 0
        ? `${summary.alta} ${summary.alta === 1 ? 'foco' : 'focos'} de alta prioridade ${PERIOD[a.period]} (${summary.total} no total).`
        : `Nenhum foco de alta prioridade ${PERIOD[a.period]}; ${summary.total} ${summary.total === 1 ? 'foco' : 'focos'} no total.`,
      a.fires.length > 1 ? 'Mais urgentes:' : 'Mais urgente:',
      ...a.fires.slice(0, LISTED).map((f, i) => {
        const where =
          f.distanceKm !== null && a.baseName
            ? `a ${f.distanceKm.toLocaleString('pt-BR')} km da base ${a.baseName}`
            : `${f.lat.toFixed(4)}, ${f.lon.toFixed(4)}`;
        return `${i + 1}. ${PRIORITY[f.priority]} · ${where} · visto ${f.lastSeenLocal}`;
      }),
    );
    if (a.fires.length > LISTED)
      lines.push(`+${a.fires.length - LISTED} no link.`);
  }
  lines.push('Fonte: INPE (focos de calor).');
  return lines.join('\n');
}
