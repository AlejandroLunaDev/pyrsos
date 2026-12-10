import type { FirePoint, FiresPage, HotMunicipality } from '@repo/contracts';
import { Controller, Get, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator.js';
import { municipalityNotFound } from '../municipalities/municipalities.errors.js';
import { MunicipalitiesRepository } from '../municipalities/municipalities.repository.js';
import { FiresRepository } from './fires.repository.js';
import {
  type FiresMapQuery,
  firesMapQuery,
  firesQuery,
  type FiresQuery,
  hotQuery,
  type HotQuery,
} from './fires.schema.js';

// Public data every visitor shares: no session (the internal secret still is), and a cheap read is not rate limited.
@Public()
@SkipThrottle({ burst: true, daily: true })
@Controller('fires')
export class FiresController {
  constructor(
    private readonly fires: FiresRepository,
    private readonly municipalities: MunicipalitiesRepository,
  ) {}

  /** An unknown municipality is a 404, so the web can tell "no such place" from "no fires there". */
  @Get()
  async list(
    @Query({ schema: firesQuery }) query: FiresQuery,
  ): Promise<FiresPage> {
    if (!(await this.municipalities.find(query.municipality)))
      throw municipalityNotFound();
    return this.fires.list(query);
  }

  @Get('map')
  async map(
    @Query({ schema: firesMapQuery }) query: FiresMapQuery,
  ): Promise<FirePoint[]> {
    if (!(await this.municipalities.find(query.municipality)))
      throw municipalityNotFound();
    return this.fires.map(query);
  }

  /** Brazil-wide: for the home when my municipality is quiet. Must stay above any ':param' route. */
  @Get('hot')
  hot(
    @Query({ schema: hotQuery }) query: HotQuery,
  ): Promise<HotMunicipality[]> {
    return this.fires.hot(query);
  }
}
