import { Module } from '@nestjs/common';
import { AlertsModule } from '../alerts/alerts.module.js';
import { FiresModule } from '../fires/fires.module.js';
import { MunicipalitiesModule } from '../municipalities/municipalities.module.js';
import { TeamsModule } from '../teams/teams.module.js';
import { ReportsController } from './reports.controller.js';
import { ReportsRepository } from './reports.repository.js';

@Module({
  imports: [AlertsModule, FiresModule, MunicipalitiesModule, TeamsModule],
  controllers: [ReportsController],
  providers: [ReportsRepository],
})
export class ReportsModule {}
