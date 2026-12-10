import type { MonthlyReport } from '@repo/contracts';
import { createHash } from 'node:crypto';
import type { ChatMessage } from '../../core/ai/ai.module.js';

const MAX_CHARS = 1200;

/** Only what the model may talk about: totals, never names of people. */
export function analysisInput(
  r: Omit<MonthlyReport, 'analysis' | 'rule' | 'dispatches' | 'teamId'>,
) {
  const peaks = [...r.byDay]
    .sort((a, b) => b.fires - a.fires || a.date.localeCompare(b.date))
    .slice(0, 3);
  return {
    municipio: `${r.municipality.name} (${r.municipality.uf})`,
    mes: r.month,
    dadosDe: r.coverage,
    focos: r.kpis.fires,
    deteccoes: r.kpis.detections,
    porPrioridade: r.byPriority,
    diasDePico: peaks,
    porBioma: r.byBiome.slice(0, 4),
    despachosDaBrigada: r.kpis.dispatches,
    despachosConcluidos: r.kpis.attended,
  };
}

export const inputHash = (input: unknown) =>
  createHash('sha256').update(JSON.stringify(input)).digest('hex');

export function analysisPrompt(input: unknown): ChatMessage[] {
  return [
    {
      role: 'system',
      content:
        'Você é a analista do Pyrsos, um app para brigadas de combate a incêndios no Brasil. Escreva um único ' +
        'parágrafo curto (até 90 palavras), em português do Brasil, analisando o mês de focos de calor de um ' +
        'município. Use somente os números do JSON; não invente números, causas nem previsões. Destaque os dias ' +
        'de pico, o peso dos focos de alta prioridade, o bioma e o atendimento da brigada, e termine com uma ' +
        'recomendação prática. Se os dados cobrem só parte do mês, diga isso. Sem títulos, listas ou markdown.',
    },
    { role: 'user', content: JSON.stringify(input) },
  ];
}

/** The model's text is untrusted: one plain paragraph, capped. Undefined when nothing usable is left. */
export function cleanAnalysis(text: string): string | undefined {
  const plain = text
    .replace(/[*_#`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return undefined;
  return plain.length <= MAX_CHARS
    ? plain
    : `${plain.slice(0, MAX_CHARS - 1).trimEnd()}…`;
}
