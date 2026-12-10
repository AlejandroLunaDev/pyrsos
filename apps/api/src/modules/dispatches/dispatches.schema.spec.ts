import { canChangeStatus, location } from './dispatches.schema.js';

describe('canChangeStatus', () => {
  it('lets an assignee only move forward or close', () => {
    expect(canChangeStatus('enviado', 'a_caminho', false)).toBe(true);
    expect(canChangeStatus('a_caminho', 'no_local', false)).toBe(true);
    expect(canChangeStatus('no_local', 'concluido', false)).toBe(true);
    expect(canChangeStatus('enviado', 'falso_alarme', false)).toBe(true);
    expect(canChangeStatus('no_local', 'a_caminho', false)).toBe(false);
  });

  it('lets a coordinator send it back, but never reopen a closed dispatch', () => {
    expect(canChangeStatus('no_local', 'a_caminho', true)).toBe(true);
    expect(canChangeStatus('concluido', 'enviado', true)).toBe(false);
    expect(canChangeStatus('falso_alarme', 'concluido', true)).toBe(false);
  });

  it('refuses a move to the same status', () => {
    expect(canChangeStatus('enviado', 'enviado', true)).toBe(false);
  });
});

describe('location', () => {
  it('rounds to about 10 m and refuses impossible points', () => {
    expect(location.parse({ lat: -16.256789, lon: -56.623456 })).toEqual({
      lat: -16.2568,
      lon: -56.6235,
      accuracy: null,
    });
    expect(location.safeParse({ lat: 91, lon: 0 }).success).toBe(false);
  });
});
