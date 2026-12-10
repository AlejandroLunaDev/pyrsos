import type { Municipality, MunicipalityBoundary, Page } from '@repo/contracts';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator.js';
import { municipalityNotFound } from './municipalities.errors.js';
import { MunicipalitiesRepository } from './municipalities.repository.js';
import {
  municipalitiesQuery,
  type MunicipalitiesQuery,
  municipalityId,
} from './municipalities.schema.js';

// Public data every visitor shares: no session (the internal secret still is), and a cheap read is not rate limited.
@Public()
@SkipThrottle({ burst: true, daily: true })
@Controller('municipalities')
export class MunicipalitiesController {
  constructor(private readonly municipalities: MunicipalitiesRepository) {}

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
}
