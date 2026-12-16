import { Controller, ForbiddenException, Get, Header, Headers, Query, SetMetadata } from '@nestjs/common';
import { canSupervise } from '../auth/auth.service';
import { PerformanceService } from './performance.service';

@Controller('developer/performance')
@SetMetadata('roles', ['supervisor'])
export class PerformanceController {
  constructor(private readonly performance: PerformanceService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  getPerformanceLab(
    @Headers('x-role') role: string,
    @Query('run') run?: string,
  ) {
    if (!canSupervise(role)) {
      throw new ForbiddenException('Hanya owner atau supervisor yang dapat mengakses Performance Lab.');
    }
    return this.performance.getDashboardData(run);
  }
}
