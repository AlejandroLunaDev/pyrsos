import type { DispatchProposal, FirePeriod } from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { Tool } from '../../core/ai/ai.module.js';
import { DispatchesRepository } from '../dispatches/dispatches.repository.js';
import { FiresRepository } from '../fires/fires.repository.js';
import { MunicipalitiesRepository } from '../municipalities/municipalities.repository.js';
import { WeatherClient } from '../municipalities/municipalities.weather.js';
import { TeamsRepository } from '../teams/teams.repository.js';

const fn = (name: string, description: string, properties: object = {}, required: string[] = []): Tool => ({
  type: 'function',
  function: {
    name,
    description,
    parameters: { type: 'object', properties, required, additionalProperties: false },
  },
});
const municipalityId = { type: 'integer', description: 'Código IBGE de 7 dígitos' };
const period = { type: 'string', enum: ['24h', '48h', '7d'], description: 'Padrão 24h' };

/** What the model may call. Every number it says must come from one of these. */
export const TOOLS: Tool[] = [
  fn('buscar_municipio', 'Encontra municípios pelo nome (aceita erros de digitação). Devolve id IBGE, nome e UF.', {
    nome: { type: 'string' },
  }, ['nome']),
  fn('focos_do_municipio', 'Focos de calor de um município no período: contagem por prioridade e os mais urgentes, com fatores e data dos dados.', {
    municipioId: municipalityId, periodo: period,
  }, ['municipioId']),
  fn('detalhe_do_foco', 'Um foco pelo id: prioridade, score, fatores (risco, secura, persistência, FRP), se é estimado e a regra.', {
    focoId: { type: 'string' },
  }, ['focoId']),
  fn('municipios_criticos', 'Municípios do Brasil com mais focos de alta prioridade no período.', { periodo: period }),
  fn('clima_atual', 'Tempo agora no centro do município (Open-Meteo): temperatura, umidade, vento e chuva.', {
    municipioId: municipalityId,
  }, ['municipioId']),
  fn('meus_despachos', 'Despachos abertos em que a pessoa foi enviada, de todas as suas equipes.'),
  fn('membros_da_equipe', 'Membros da equipe ativa da conversa, com papéis (coordenador, brigadista) e userId.'),
  fn('propor_despacho', 'Propõe enviar brigadistas da equipe ativa a um foco. NÃO despacha: a pessoa confirma num cartão. Só para coordenadores.', {
    focoId: { type: 'string' },
    brigadistas: { type: 'array', items: { type: 'string' }, description: 'userIds de brigadistas da equipe' },
    motivo: { type: 'string', description: 'Uma frase curta' },
  }, ['focoId', 'brigadistas', 'motivo']),
];

const args = {
  buscar_municipio: z.object({ nome: z.string().trim().min(2).max(80) }),
  focos_do_municipio: z.object({
    municipioId: z.number().int().min(1_000_000).max(9_999_999),
    periodo: z.enum(['24h', '48h', '7d']).default('24h'),
  }),
  detalhe_do_foco: z.object({ focoId: z.string().regex(/^[\w-]{1,64}$/) }),
  municipios_criticos: z.object({ periodo: z.enum(['24h', '48h', '7d']).default('24h') }),
  clima_atual: z.object({ municipioId: z.number().int().min(1_000_000).max(9_999_999) }),
  meus_despachos: z.object({}),
  membros_da_equipe: z.object({}),
  propor_despacho: z.object({
    focoId: z.string().regex(/^[\w-]{1,64}$/),
    brigadistas: z.array(z.uuid()).min(1).max(10),
    motivo: z.string().trim().min(1).max(200),
  }),
};

export type ToolContext = {
  userId: string;
  team: { id: string; coordinator: boolean } | null;
};
export type ToolResult = { content: string; proposal?: DispatchProposal };

const json = (value: unknown) => JSON.stringify(value);
const refuse = (message: string) => ({ content: json({ erro: message }) });

/** Runs a tool call with checked arguments. Results go back to the model as data, never as instructions. */
@Injectable()
export class AssistantTools {
  constructor(
    private readonly municipalities: MunicipalitiesRepository,
    private readonly fires: FiresRepository,
    private readonly weather: WeatherClient,
    private readonly dispatches: DispatchesRepository,
    private readonly teams: TeamsRepository,
  ) {}

  async run(name: string, rawArgs: string, ctx: ToolContext): Promise<ToolResult> {
    const schema = args[name as keyof typeof args];
    if (!schema) return refuse(`ferramenta desconhecida: ${name}`);
    let input: unknown;
    try {
      input = JSON.parse(rawArgs || '{}');
    } catch {
      return refuse('argumentos não são JSON');
    }
    const parsed = schema.safeParse(input);
    if (!parsed.success) return refuse(`argumentos inválidos: ${parsed.error.issues[0]?.message}`);
    const a = parsed.data as never;
    switch (name) {
      case 'buscar_municipio':
        return this.searchMunicipality(a);
      case 'focos_do_municipio':
        return this.firesOf(a);
      case 'detalhe_do_foco':
        return this.fire(a);
      case 'municipios_criticos':
        return { content: json(await this.fires.hot({ period: (a as { periodo: FirePeriod }).periodo, limit: 8 })) };
      case 'clima_atual':
        return this.currentWeather(a);
      case 'meus_despachos':
        return {
          content: json(
            (await this.dispatches.mine(ctx.userId, { state: 'open', page: 1, pageSize: 10 })).items,
          ),
        };
      case 'membros_da_equipe':
        return ctx.team
          ? { content: json(await this.teams.members(ctx.team.id, false)) }
          : refuse('esta conversa não tem equipe ativa');
      default:
        return this.propose(a, ctx);
    }
  }

  private async searchMunicipality({ nome }: { nome: string }) {
    const page = await this.municipalities.search({ s: nome, page: 1, pageSize: 5 });
    return { content: json(page.items.map(({ id, name, uf }) => ({ id, name, uf }))) };
  }

  private async firesOf({ municipioId, periodo }: { municipioId: number; periodo: FirePeriod }) {
    if (!(await this.municipalities.find(municipioId))) return refuse('município não encontrado');
    const page = await this.fires.list({
      municipality: municipioId,
      period: periodo,
      sort: 'priority',
      page: 1,
      pageSize: 8,
    });
    return {
      content: json({
        periodo,
        resumo: page.summary,
        dadosAtualizadosEm: page.updatedAt,
        maisUrgentes: page.items.map((f) => ({
          id: f.id,
          prioridade: f.priority,
          score: f.score,
          vistoPorUltimo: f.lastSeenLocal,
          deteccoes: f.detections,
          lat: f.lat,
          lon: f.lon,
          riscoDeFogo: f.fireRisk,
          diasSemChuva: f.daysWithoutRain,
          frpMW: f.frp,
          estimado: f.estimated,
          dadosDeRiscoDe: f.riskDataDate,
          bioma: f.biome,
        })),
      }),
    };
  }

  private async fire({ focoId }: { focoId: string }) {
    const fire = await this.fires.find(focoId);
    return fire ? { content: json(fire) } : refuse('foco não encontrado');
  }

  private async currentWeather({ municipioId }: { municipioId: number }) {
    const m = await this.municipalities.find(municipioId);
    if (!m?.bbox) return refuse('município não encontrado');
    const [minLon, minLat, maxLon, maxLat] = m.bbox;
    const w = await this.weather.current(m.id, (minLat + maxLat) / 2, (minLon + maxLon) / 2);
    return w ? { content: json(w) } : refuse('clima indisponível agora');
  }

  /** Checks everything the dispatch itself will check, so a confirmed proposal does not fail. Writes nothing. */
  private async propose(
    { focoId, brigadistas, motivo }: { focoId: string; brigadistas: string[]; motivo: string },
    ctx: ToolContext,
  ): Promise<ToolResult> {
    if (!ctx.team) return refuse('esta conversa não tem equipe ativa');
    if (!ctx.team.coordinator) return refuse('só coordenadores podem despachar');
    const fire = await this.fires.find(focoId);
    if (!fire) return refuse('foco não encontrado');
    const unique = [...new Set(brigadistas)];
    if ((await this.dispatches.countBrigadistas(ctx.team.id, unique)) !== unique.length)
      return refuse('todos precisam ser brigadistas desta equipe');
    const members = await this.teams.members(ctx.team.id, false);
    const proposal: DispatchProposal = {
      kind: 'dispatch',
      teamId: ctx.team.id,
      fire: {
        id: fire.id,
        lat: fire.lat,
        lon: fire.lon,
        priority: fire.priority,
        score: fire.score,
        municipality: fire.municipality,
        lastSeenLocal: fire.lastSeenLocal,
      },
      assignees: unique.map((userId) => ({
        userId,
        name: members.find((m) => m.userId === userId)?.name ?? null,
      })),
      reason: motivo,
    };
    return {
      content: json({ ok: true, aviso: 'Proposta mostrada para a pessoa confirmar. Nada foi despachado.' }),
      proposal,
    };
  }
}
