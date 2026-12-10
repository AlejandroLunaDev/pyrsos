import type { Base } from '@repo/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { UserId } from '../auth/user-id.decorator.js';
import { uuid } from '../teams/teams.schema.js';
import { baseLimit, baseNotFound } from './bases.errors.js';
import { BasesRepository } from './bases.repository.js';
import {
  createBase,
  type CreateBase,
  updateBase,
  type UpdateBase,
} from './bases.schema.js';

/** My brigade bases: where fire distances are measured from. Every route needs a session. */
@Controller('me/bases')
export class BasesController {
  constructor(private readonly bases: BasesRepository) {}

  @Get()
  list(@UserId() userId: string): Promise<Base[]> {
    return this.bases.list(userId);
  }

  @Post()
  async create(
    @UserId() userId: string,
    @Body({ schema: createBase }) body: CreateBase,
  ): Promise<Base> {
    const base = await this.bases.create(userId, body);
    if (!base) throw baseLimit();
    return base;
  }

  @Patch(':id')
  async update(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Body({ schema: updateBase }) body: UpdateBase,
  ): Promise<Base> {
    const id = uuid.safeParse(raw);
    const base = id.success
      ? await this.bases.update(id.data, userId, body)
      : undefined;
    if (!base) throw baseNotFound();
    return base;
  }

  @Delete(':id')
  @HttpCode(204)
  async delete(
    @UserId() userId: string,
    @Param('id') raw: string,
  ): Promise<void> {
    const id = uuid.safeParse(raw);
    if (!id.success || !(await this.bases.delete(id.data, userId)))
      throw baseNotFound();
  }
}
