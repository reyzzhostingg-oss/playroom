import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthService } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Liveness check' })
  getLiveness(): { status: string; service: string; timestamp: string } {
    return this.healthService.getLiveness();
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness check including PostgreSQL' })
  getReadiness(): Promise<{
    status: string;
    database: string;
    timestamp: string;
  }> {
    return this.healthService.getReadiness();
  }
}