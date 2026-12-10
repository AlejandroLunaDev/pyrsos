import type { DispatchProposal, FirePeriod } from '@repo/contracts';
import { Injectable, Logger } from '@nestjs/common';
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
  fn('membros_da_equipe', 'Membros de uma equipe da pessoa (a ativa, se não disser), com papéis e userId.', {
    equipeId: { type: 'string' },
  }),
  fn('disponibilidade', 'Brigadistas das equipes da pessoa (ou de uma): quem está livre e quem está num despacho aberto (status, município), e há quantos minutos a posição foi vista.', {
    equipeId: { type: 'string' },
  }),
  fn('propor_despacho', 'Propõe enviar brigadistas a um foco (focoId) ou a um lugar (municipioId, ou lat e lon). NÃO despacha: a pessoa confirma num cartão. Só para quem coordena a equipe.', {
    equipeId: { type: 'string', description: 'Equipe que despacha; padrão: a ativa, ou a única que a pessoa coordena' },
    focoId: { type: 'string' },
    municipioId: municipalityId,
    lat: { type: 'number' },
    lon: { type: 'number' },
    lugar: { type: 'string', description: 'Nome curto do lugar, quando não é um foco' },
    brigadistas: { type: 'array', items: { type: 'string' }, description: 'userIds de brigadistas da equipe' },
    motivo: { type: 'string', description: 'Uma frase curta' },
  }, ['brigadistas', 'motivo']),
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
  membros_da_equipe: z.object({ equipeId: z.uuid().optional() }),
  disponibilidade: z.object({ equipeId: z.uuid().optional() }),
  propor_despacho: z
    .object({
      equipeId: z.uuid().optional(),
      focoId: z.string().regex(/^[\w-]{1,64}$/).optional(),
      municipioId: z.number().int().min(1_000_000).max(9_999_999).optional(),
      lat: z.number().min(-90).max(90).optional(),
      lon: z.number().min(-180).max(180).optional(),
      lugar: z.string().trim().max(80).optional(),
      brigadistas: z.array(z.uuid()).min(1).max(10),
      motivo: z.string().trim().min(1).max(200),
    })
    .refine((a) => a.focoId || a.municipioId || (a.lat !== undefined && a.lon !== undefined), {
      message: 'diga o foco (focoId), o município (municipioId) ou lat e lon',
    }),
};

export type ToolContext = {
  userId: string;
  teams: { id: string; name: string; coordinator: boolean }[];
  activeTeamId: string | null;
};
export type ToolResult = { content: string; proposal?: DispatchProposal };

const json = (value: unknown) => JSON.stringify(value);
const refuse = (message: string) => ({ content: json({ erro: message }) });

/** Runs a tool call with checked arguments. Results go back to the model as data, never as instructions. */
@Injectable()
export class AssistantTools {
  private readonly logger = new Logger('AssistantTools');

  constructor(
    private readonly municipalities: MunicipalitiesRepository,
    private readonly fires: FiresRepository,
    private readonly weather: WeatherClient,
    private readonly dispatches: DispatchesRepository,
    private readonly teams: TeamsRepository,
  ) {}

  /** A tool that fails tells the model so; the conversation never fails with it. */
  async run(name: string, rawArgs: string, ctx: ToolContext): Promise<ToolResult> {
    try {
      return await this.call(name, rawArgs, ctx);
    } catch (error) {
      this.logger.error(`${name} failed: ${(error as Error).message}`);
      return refuse('não consegui consultar agora');
    }
  }

  private async call(name: string, rawArgs: string, ctx: ToolContext): Promise<ToolResult> {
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
      case 'membros_da_equipe': {
        const team = this.team(ctx, (a as { equipeId?: string }).equipeId, false);
        return typeof team === 'string'
          ? refuse(team)
          : { content: json(await this.teams.members(team.id, false)) };
      }
      case 'disponibilidade': {
        const { equipeId } = a as { equipeId?: string };
        const ids = equipeId ? ctx.teams.filter((t) => t.id === equipeId).map((t) => t.id) : ctx.teams.map((t) => t.id);
        if (ids.length === 0) return refuse(equipeId ? 'equipe não encontrada' : 'a pessoa não tem equipes');
        const rows = await this.dispatches.availability(ids);
        return {
          content: json(
            rows.map((r) => ({
              equipe: r.team,
              nome: r.name,
              userId: r.userId,
              estado: r.busy ? `em despacho (${r.busy.status}${r.busy.municipality ? `, ${r.busy.municipality}` : ''})` : 'livre',
              posicaoHaMinutos: r.locationMinutesAgo,
            })),
          ),
        };
      }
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

  /** The team a tool acts on: the one named, the conversation's, or the only one that fits. A string is a refusal. */
  private team(ctx: ToolContext, id: string | undefined, coordinator: boolean) {
    const pool = coordinator ? ctx.teams.filter((t) => t.coordinator) : ctx.teams;
    const wanted = id ?? ctx.activeTeamId;
    if (wanted) {
      const team = pool.find((t) => t.id === wanted);
      if (team) return team;
      return coordinator && ctx.teams.some((t) => t.id === wanted)
        ? 'só quem coordena a equipe pode despachar'
        : 'equipe não encontrada';
    }
    if (pool.length === 1) return pool[0]!;
    if (pool.length === 0) return coordinator ? 'a pessoa não coordena nenhuma equipe' : 'a pessoa não tem equipes';
    return `diga qual equipe (equipeId): ${pool.map((t) => `${t.name} = ${t.id}`).join('; ')}`;
  }

  /** Checks everything the dispatch itself will check, so a confirmed proposal does not fail. Writes nothing. */
  private async propose(
    a: {
      equipeId?: string;
      focoId?: string;
      municipioId?: number;
      lat?: number;
      lon?: number;
      lugar?: string;
      brigadistas: string[];
      motivo: string;
    },
    ctx: ToolContext,
  ): Promise<ToolResult> {
    const team = this.team(ctx, a.equipeId, true);
    if (typeof team === 'string') return refuse(team);
    let fire: DispatchProposal['fire'] = null;
    let target: DispatchProposal['target'];
    if (a.focoId) {
      const found = await this.fires.find(a.focoId);
      if (!found) return refuse('foco não encontrado');
      fire = {
        id: found.id,
        lat: found.lat,
        lon: found.lon,
        priority: found.priority,
        score: found.score,
        municipality: found.municipality,
        lastSeenLocal: found.lastSeenLocal,
      };
      target = { lat: found.lat, lon: found.lon, label: `Foco em ${found.municipality}` };
    } else if (a.municipioId) {
      const m = await this.municipalities.find(a.municipioId);
      if (!m?.bbox) return refuse('município não encontrado');
      const [minLon, minLat, maxLon, maxLat] = m.bbox;
      target = {
        lat: Number(((minLat + maxLat) / 2).toFixed(5)),
        lon: Number(((minLon + maxLon) / 2).toFixed(5)),
        label: a.lugar || `Centro de ${m.name} (${m.uf})`,
      };
    } else {
      target = { lat: a.lat!, lon: a.lon!, label: a.lugar || `${a.lat!.toFixed(4)}, ${a.lon!.toFixed(4)}` };
    }
    const unique = [...new Set(a.brigadistas)];
    if ((await this.dispatches.countBrigadistas(team.id, unique)) !== unique.length)
      return refuse('todos precisam ser brigadistas desta equipe (veja membros_da_equipe)');
    const members = await this.teams.members(team.id, false);
    const proposal: DispatchProposal = {
      kind: 'dispatch',
      teamId: team.id,
      teamName: team.name,
      fire,
      target,
      assignees: unique.map((userId) => ({
        userId,
        name: members.find((m) => m.userId === userId)?.name ?? null,
      })),
      reason: a.motivo,
    };
    return {
      content: json({ ok: true, aviso: 'Proposta mostrada para a pessoa confirmar. Nada foi despachado.' }),
      proposal,
    };
  }
}
