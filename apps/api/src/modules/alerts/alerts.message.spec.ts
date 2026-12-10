import type { Fire } from '@repo/contracts';
import { alertMessage } from './alerts.message.js';

const fire = (over: Partial<Fire>): Fire =>
  ({
    lat: -0.59271,
    lon: -51.70519,
    priority: 'alta',
    distanceKm: null,
    lastSeenLocal: '09/12/2026 21:24',
    ...over,
  }) as Fire;
const base = {
  municipality: { name: 'Mazagão', uf: 'AP' },
  period: '24h' as const,
  baseName: null,
};

describe('alertMessage', () => {
  it('counts alta fires and lists the top three, the rest behind the link', () => {
    const text = alertMessage({
      ...base,
      summary: { alta: 4, media: 2, baixa: 0, total: 6, detections: 9 },
      fires: [fire({}), fire({}), fire({}), fire({})],
    });
    expect(text).toContain('Alerta Pyrsos: Mazagão (AP)');
    expect(text).toContain('4 focos de alta prioridade nas últimas 24 h (6 no total).');
    expect(text).toContain('1. ALTA · -0.5927, -51.7052 · visto 09/12/2026 21:24');
    expect(text).not.toContain('4. ALTA');
    expect(text).toContain('+1 no link.');
  });

  it('says the distance from the base, in Brazilian decimals', () => {
    const text = alertMessage({
      ...base,
      baseName: 'Sede',
      summary: { alta: 1, media: 0, baixa: 0, total: 1, detections: 1 },
      fires: [fire({ distanceKm: 12.5 })],
    });
    expect(text).toContain('1 foco de alta prioridade');
    expect(text).toContain('Mais urgente:');
    expect(text).toContain('a 12,5 km da base Sede');
  });

  it('is honest when there is no alta, and when there is nothing', () => {
    expect(
      alertMessage({
        ...base,
        summary: { alta: 0, media: 3, baixa: 0, total: 3, detections: 3 },
        fires: [fire({ priority: 'media' })],
      }),
    ).toContain('Nenhum foco de alta prioridade nas últimas 24 h; 3 focos no total.');
    const none = alertMessage({
      ...base,
      period: '7d',
      summary: { alta: 0, media: 0, baixa: 0, total: 0, detections: 0 },
      fires: [],
    });
    expect(none).toContain('Nenhum foco de calor detectado nos últimos 7 dias.');
    expect(none).not.toContain('Mais urgente');
  });
});
