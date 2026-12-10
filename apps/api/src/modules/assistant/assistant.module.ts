import { Module } from '@nestjs/common';
import { DispatchesModule } from '../dispatches/dispatches.module.js';
import { FiresModule } from '../fires/fires.module.js';
import { MunicipalitiesModule } from '../municipalities/municipalities.module.js';
import { TeamsModule } from '../teams/teams.module.js';
import { AssistantController } from './assistant.controller.js';
import { AssistantMemory } from './assistant.memory.js';
import { AssistantRepository } from './assistant.repository.js';
import { AssistantService } from './assistant.service.js';
import { AssistantTools } from './assistant.tools.js';

@Module({
  imports: [DispatchesModule, FiresModule, MunicipalitiesModule, TeamsModule],
  controllers: [AssistantController],
  providers: [AssistantRepository, AssistantMemory, AssistantTools, AssistantService],
})
export class AssistantModule {}
