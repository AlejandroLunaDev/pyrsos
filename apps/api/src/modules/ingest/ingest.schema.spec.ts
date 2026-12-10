import {
  bboxOf,
  type Geometry,
  INPE_COLUMNS,
  parseInpeCsv,
  timezoneOf,
} from './ingest.schema.js';

const HEADER = INPE_COLUMNS.join(',');
// Real lines from focos_diario_br_20261208.csv, including INPE's dirty values.
const CLEAN =
  '526a8880-0392-3c3e-9e7a-efab65df0dd5,  -3.818100, -52.032300,2026-12-08 00:00:00,GOES-19,SENADOR JOSÉ PORFÍRIO,PARÁ,Brasil,1507805,15,33,0,20.18,0.0,Amazônia,69.0';
const NO_RISK =
  '0735c2ea-91c8-35ba-b4da-1417514e556a,  -1.169190, -45.996830,2026-12-08 03:59:00,NOAA-21,CARUTAPERA,MARANHÃO,Brasil,2102903,21,33,-999,0.06,-999.0,Amazônia,3.4';
const NO_FRP =
  'aaaa,-16.25,-56.62,2026-12-08 18:10:00,NOAA-20,POCONÉ,MATO GROSSO,Brasil,5106505,51,33,12,0.0,0.85,Pantanal,';

describe('parseInpeCsv', () => {
  it('trims lat/lon and reads GMT as an instant', () => {
    const { rows, skipped } = parseInpeCsv(`${HEADER}\n${CLEAN}\n`);

    expect(skipped).toBe(0);
    expect(rows[0]).toMatchObject({
      lat: -3.8181,
      lon: -52.0323,
      municipality_id: 1507805,
      biome: 'Amazônia',
      frp: 69,
    });
    expect(rows[0]?.detected_at.toISOString()).toBe('2026-12-08T00:00:00.000Z');
    expect(rows[0]?.timezone).toBe('America/Sao_Paulo');
  });

  it('turns -999 risk and days without rain into null, and keeps the rest', () => {
    const { rows } = parseInpeCsv(`${HEADER}\r\n${NO_RISK}\r\n`);

    expect(rows[0]).toMatchObject({
      fire_risk: null,
      days_without_rain: null,
      precipitation: 0.06,
      frp: 3.4,
    });
  });

  it('turns a blank FRP into null and gives MT its UTC-4 zone', () => {
    const { rows } = parseInpeCsv(`${HEADER}\n${NO_FRP}`);

    expect(rows[0]).toMatchObject({
      frp: null,
      fire_risk: 0.85,
      days_without_rain: 12,
      timezone: 'America/Cuiaba',
    });
  });

  it('skips and counts broken lines instead of failing the file', () => {
    const broken = [
      'x,1,2',
      CLEAN.replace('-3.818100', 'abc'),
      CLEAN.replace('1507805', '15'),
    ];
    const { rows, skipped } = parseInpeCsv(
      [HEADER, CLEAN, ...broken].join('\n'),
    );

    expect(rows).toHaveLength(1);
    expect(skipped).toBe(3);
  });

  it('refuses a file whose header changed', () => {
    expect(() => parseInpeCsv('id,lat,lon\n1,2,3')).toThrow(
      /Unexpected INPE header/,
    );
  });
});

describe('timezoneOf', () => {
  it('maps each state to its clock', () => {
    expect(timezoneOf(5003207)).toBe('America/Campo_Grande'); // Corumbá-MS
    expect(timezoneOf(1200401)).toBe('America/Rio_Branco'); // Rio Branco-AC, UTC-5
    expect(timezoneOf(5200605)).toBe('America/Sao_Paulo'); // Alto Paraíso-GO
    expect(timezoneOf(2605459)).toBe('America/Noronha');
  });
});

describe('bboxOf', () => {
  it('spans every ring of a multipolygon', () => {
    const g: Geometry = {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [-56, -16],
            [-55, -16],
            [-55, -15],
            [-56, -16],
          ],
        ],
        [
          [
            [-57.5, -17.25],
            [-57, -17],
            [-57.5, -17.25],
          ],
        ],
      ],
    };
    expect(bboxOf(g)).toEqual([-57.5, -17.25, -55, -15]);
  });

  it('reads a plain polygon', () => {
    expect(
      bboxOf({
        type: 'Polygon',
        coordinates: [
          [
            [-62.4, -13.1],
            [-62.2, -13.0],
            [-62.4, -13.1],
          ],
        ],
      }),
    ).toEqual([-62.4, -13.1, -62.2, -13.0]);
  });
});
