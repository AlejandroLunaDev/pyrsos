import { parseExtraction } from './assistant.extraction.js';

describe('parseExtraction', () => {
  const known = new Set(['f1', 'f2']);

  it('keeps valid ops, only on ids it was shown, and the episode', () => {
    const text = '```json\n' + JSON.stringify({
      facts: [
        { op: 'add', text: 'Coordena a brigada de Poconé' },
        { op: 'update', id: 'f1', text: 'Prefere avisos curtos' },
        { op: 'delete', id: 'f2' },
        { op: 'delete', id: 'someone-elses' },
        { op: 'add', text: '' },
        { op: 'drop table' },
      ],
      episode: 'Pediu os focos de alta em Poconé.',
    }) + '\n```';
    expect(parseExtraction(text, known)).toEqual({
      ops: [
        { op: 'add', text: 'Coordena a brigada de Poconé' },
        { op: 'update', id: 'f1', text: 'Prefere avisos curtos' },
        { op: 'delete', id: 'f2' },
      ],
      episode: 'Pediu os focos de alta em Poconé.',
    });
  });

  it('caps the ops and survives prose or broken JSON', () => {
    const many = JSON.stringify({
      facts: Array.from({ length: 9 }, (_, i) => ({ op: 'add', text: `fato ${i}` })),
    });
    expect(parseExtraction(many, known).ops).toHaveLength(5);
    expect(parseExtraction('Nada a guardar.', known)).toEqual({ ops: [], episode: null });
    expect(parseExtraction('{"facts": [', known)).toEqual({ ops: [], episode: null });
  });
});
