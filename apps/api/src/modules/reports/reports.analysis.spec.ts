import { cleanAnalysis, inputHash } from './reports.analysis.js';

describe('cleanAnalysis', () => {
  it('flattens markdown and whitespace into one paragraph', () => {
    expect(cleanAnalysis('## Resumo\n\n**Mazagão** teve   _muitos_ focos.\n')).toBe(
      'Resumo Mazagão teve muitos focos.',
    );
  });

  it('caps a runaway answer and drops an empty one', () => {
    const long = cleanAnalysis('a '.repeat(2000))!;
    expect(long.length).toBe(1200);
    expect(long.endsWith('…')).toBe(true);
    expect(cleanAnalysis(' ** ')).toBeUndefined();
  });
});

describe('inputHash', () => {
  it('changes with the numbers, not with nothing', () => {
    expect(inputHash({ focos: 1 })).toBe(inputHash({ focos: 1 }));
    expect(inputHash({ focos: 1 })).not.toBe(inputHash({ focos: 2 }));
  });
});
