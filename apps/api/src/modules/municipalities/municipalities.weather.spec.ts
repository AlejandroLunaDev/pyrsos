import { compassPoint } from './municipalities.weather.js';

describe('compassPoint', () => {
  it('names the eight Portuguese points, wrapping around north', () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315].map(compassPoint)).toEqual([
      'N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO',
    ]);
    expect(compassPoint(350)).toBe('N');
    expect(compassPoint(22)).toBe('N');
    expect(compassPoint(23)).toBe('NE');
    expect(compassPoint(-90)).toBe('O');
  });
});
