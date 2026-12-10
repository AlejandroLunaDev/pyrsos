import { Module } from '@nestjs/common';
import { BasesModule } from '../bases/bases.module.js';
import { FiresModule } from '../fires/fires.module.js';
import { MunicipalitiesModule } from '../municipalities/municipalities.module.js';
import { TeamsModule } from '../teams/teams.module.js';
import { AlertsController } from './alerts.controller.js';
import { AlertsRepository } from './alerts.repository.js';

@Module({
  imports: [BasesModule, FiresModule, MunicipalitiesModule, TeamsModule],
  controllers: [AlertsController],
  providers: [AlertsRepository],
  exports: [AlertsRepository],
})
export class AlertsModule {}
