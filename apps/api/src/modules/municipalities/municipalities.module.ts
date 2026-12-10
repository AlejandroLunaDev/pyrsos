import { Module } from '@nestjs/common';
import { MunicipalitiesController } from './municipalities.controller.js';
import { MunicipalitiesRepository } from './municipalities.repository.js';
import { WeatherClient } from './municipalities.weather.js';

@Module({
  controllers: [MunicipalitiesController],
  providers: [MunicipalitiesRepository, WeatherClient],
  exports: [MunicipalitiesRepository, WeatherClient],
})
export class MunicipalitiesModule {}
