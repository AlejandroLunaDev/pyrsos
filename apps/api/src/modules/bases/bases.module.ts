import { Module } from '@nestjs/common';
import { BasesController } from './bases.controller.js';
import { BasesRepository } from './bases.repository.js';

@Module({
  controllers: [BasesController],
  providers: [BasesRepository],
  exports: [BasesRepository],
})
export class BasesModule {}
