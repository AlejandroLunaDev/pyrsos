import { Module } from '@nestjs/common';
import { TeamsModule } from '../teams/teams.module.js';
import { DispatchesController } from './dispatches.controller.js';
import { DispatchesRepository } from './dispatches.repository.js';

@Module({
  imports: [TeamsModule],
  controllers: [DispatchesController],
  providers: [DispatchesRepository],
})
export class DispatchesModule {}
