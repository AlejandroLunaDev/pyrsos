import type {
  FireDetail,
  FirePoint,
  FiresPage,
  HotMunicipality,
} from '@repo/contracts';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator.js';
import { municipalityNotFound } from '../municipalities/municipalities.errors.js';
import { MunicipalitiesRepository } from '../municipalities/municipalities.repository.js';
import { fireNotFound } from './fires.errors.js';
import { FiresRepository } from './fires.repository.js';
import {
  fireQuery,
  type FireQuery,
  type FiresMapQuery,
  firesMapQuery,
  firesQuery,
  type FiresQuery,
  hotQuery,
  type HotQuery,
  PRIORITY_RULE,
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

  /** One fire and the rule that scored it ("Por que é alta?"). Declared last: ':id' would swallow 'map' and 'hot'. */
  @Get(':id')
  async find(
    @Param('id') id: string,
    @Query({ schema: fireQuery }) query: FireQuery,
  ): Promise<FireDetail> {
    // INPE ids are short ASCII; anything else cannot exist, so it is the same 404 without a query.
    const fire = /^[\w-]{1,64}$/.test(id)
      ? await this.fires.find(id, query.near)
      : undefined;
    if (!fire) throw fireNotFound();
    return { ...fire, rule: PRIORITY_RULE };
  }
}
