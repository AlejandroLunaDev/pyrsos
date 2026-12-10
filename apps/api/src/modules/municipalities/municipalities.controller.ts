import type {
  Municipality,
  MunicipalityBoundary,
  Page,
  Weather,
} from '@repo/contracts';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator.js';
import {
  municipalityNotFound,
  weatherUnavailable,
} from './municipalities.errors.js';
import { MunicipalitiesRepository } from './municipalities.repository.js';
import {
  municipalitiesQuery,
  type MunicipalitiesQuery,
  municipalityId,
} from './municipalities.schema.js';
import { WeatherClient } from './municipalities.weather.js';

// Public data every visitor shares: no session (the internal secret still is), and a cheap read is not rate limited.
@Public()
@SkipThrottle({ burst: true, daily: true })
@Controller('municipalities')
export class MunicipalitiesController {
  constructor(
    private readonly municipalities: MunicipalitiesRepository,
    private readonly weather: WeatherClient,
  ) {}

  @Get()
  search(
    @Query({ schema: municipalitiesQuery }) query: MunicipalitiesQuery,
  ): Promise<Page<Municipality>> {
    return this.municipalities.search(query);
  }

  /** A malformed id is the municipality's 404: an id that cannot exist is a municipality that does not exist. */
  @Get(':id')
  async find(@Param('id') raw: string): Promise<Municipality> {
    const id = municipalityId.safeParse(raw);
    const municipality = id.success
      ? await this.municipalities.find(id.data)
      : undefined;
    if (!municipality) throw municipalityNotFound();
    return municipality;
  }

  /** The outline for the map. It never changes between ingestions: the web caches it for hours. */
  @Get(':id/boundary')
  async boundary(@Param('id') raw: string): Promise<MunicipalityBoundary> {
    const id = municipalityId.safeParse(raw);
    const boundary = id.success
      ? await this.municipalities.boundary(id.data)
      : undefined;
    if (!boundary) throw municipalityNotFound();
    return boundary;
  }

  /** Current weather at the municipality's center: context for the map, never part of the score. */
  @Get(':id/weather')
  async currentWeather(@Param('id') raw: string): Promise<Weather> {
    const id = municipalityId.safeParse(raw);
    const municipality = id.success
      ? await this.municipalities.find(id.data)
      : undefined;
    if (!municipality?.bbox) throw municipalityNotFound();
    const [minLon, minLat, maxLon, maxLat] = municipality.bbox;
    const weather = await this.weather.current(
      municipality.id,
      Number(((minLat + maxLat) / 2).toFixed(4)),
      Number(((minLon + maxLon) / 2).toFixed(4)),
    );
    if (!weather) throw weatherUnavailable();
    return weather;
  }
}
