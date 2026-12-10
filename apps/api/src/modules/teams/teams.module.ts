import { Module } from '@nestjs/common';
import { MunicipalitiesModule } from '../municipalities/municipalities.module.js';
import { TeamAccess } from './teams.access.js';
import { TeamsController } from './teams.controller.js';
import { TeamsRepository } from './teams.repository.js';

@Module({
  imports: [MunicipalitiesModule],
  controllers: [TeamsController],
  providers: [TeamsRepository, TeamAccess],
  exports: [TeamAccess, TeamsRepository],
})
export class TeamsModule {}
