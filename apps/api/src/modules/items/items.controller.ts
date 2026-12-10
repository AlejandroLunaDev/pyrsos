import type { Item, Page } from '@repo/contracts';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator.js';
import { itemNotFound } from './items.errors.js';
import { ItemsRepository } from './items.repository.js';
import { itemId, itemsQuery, type ItemsQuery } from './items.schema.js';

// Shared by every visitor: no session needed (the internal secret still is), and a cheap read is not rate limited.
@Public()
@SkipThrottle({ burst: true, daily: true })
@Controller('items')
export class ItemsController {
  constructor(private readonly items: ItemsRepository) {}

  @Get()
  list(@Query({ schema: itemsQuery }) query: ItemsQuery): Promise<Page<Item>> {
    return this.items.list(query);
  }

  /** A malformed id is the item's 404, not a 400: an id that cannot exist is an item that does not exist. */
  @Get(':id')
  async find(@Param('id') raw: string): Promise<Item> {
    const id = itemId.safeParse(raw);
    const item = id.success ? await this.items.find(id.data) : undefined;
    if (!item) throw itemNotFound();
    return item;
  }
}
