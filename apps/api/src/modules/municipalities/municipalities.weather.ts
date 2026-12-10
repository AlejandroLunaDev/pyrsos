import type { Weather } from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

const TTL_MS = 15 * 60_000;
const POINTS = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];

/** Open-Meteo's answer, checked: it is outside input. */
const openMeteo = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    relative_humidity_2m: z.number(),
    wind_speed_10m: z.number(),
    wind_direction_10m: z.number(),
    precipitation: z.number(),
  }),
});

export const compassPoint = (deg: number) =>
  POINTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]!;

/** Current conditions from Open-Meteo (free, no key), cached per municipality: it updates every 15 minutes anyway. */
@Injectable()
export class WeatherClient {
  // shortcut: in-memory cache, lost on restart and not shared between instances; fine on one free instance.
  private readonly cache = new Map<number, { at: number; weather: Weather }>();

  /** Undefined when Open-Meteo cannot be reached or answers something unexpected. */
  async current(
    municipalityId: number,
    lat: number,
    lon: number,
  ): Promise<Weather | undefined> {
    const hit = this.cache.get(municipalityId);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.weather;
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=GMT` +
      '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation';
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) return undefined;
      const parsed = openMeteo.safeParse(await response.json());
      if (!parsed.success) return undefined;
      const c = parsed.data.current;
      const weather: Weather = {
        temperatureC: c.temperature_2m,
        relativeHumidity: c.relative_humidity_2m,
        windSpeedKmh: c.wind_speed_10m,
        windDirectionDeg: c.wind_direction_10m,
        windDirection: compassPoint(c.wind_direction_10m),
        precipitationMm: c.precipitation,
        // GMT was asked for, and Open-Meteo leaves the zone out: "2026-12-10T03:45".
        observedAt: new Date(`${c.time}:00Z`).toISOString(),
        source: 'Open-Meteo',
      };
      this.cache.set(municipalityId, { at: Date.now(), weather });
      return weather;
    } catch {
      return undefined;
    }
  }
}
