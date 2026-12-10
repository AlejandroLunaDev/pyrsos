import { Module } from '@nestjs/common';
import { MunicipalitiesModule } from '../municipalities/municipalities.module.js';
import { FiresController } from './fires.controller.js';
import { FiresRepository } from './fires.repository.js';

@Module({
  imports: [MunicipalitiesModule],
  controllers: [FiresController],
  providers: [FiresRepository],
  exports: [FiresRepository],
})
export class FiresModule {}
