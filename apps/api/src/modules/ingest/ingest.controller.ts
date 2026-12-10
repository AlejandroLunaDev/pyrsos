import { Controller, HttpCode, Post } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator.js';
import { type IngestResult, IngestService } from './ingest.service.js';

// Called by the scheduled GitHub Action with x-internal-secret: no session, and never rate limited.
@Public()
@SkipThrottle({ burst: true, daily: true })
@Controller('ingest')
export class IngestController {
  constructor(private readonly ingest: IngestService) {}

  @Post()
  @HttpCode(200)
  run(): Promise<IngestResult> {
    return this.ingest.run();
  }
}
