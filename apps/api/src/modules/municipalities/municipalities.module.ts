import { Module } from '@nestjs/common';
import { MunicipalitiesController } from './municipalities.controller.js';
import { MunicipalitiesRepository } from './municipalities.repository.js';

@Module({
  controllers: [MunicipalitiesController],
  providers: [MunicipalitiesRepository],
  exports: [MunicipalitiesRepository],
})
export class MunicipalitiesModule {}
