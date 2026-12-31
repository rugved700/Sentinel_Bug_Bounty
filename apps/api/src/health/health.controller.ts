import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import { DOMAIN_MODULES, DomainModuleName, HealthStatusResponse } from '@sentinel/contracts';
import { HealthService } from './health.service';

class HealthStatusDto implements HealthStatusResponse {
  @ApiProperty({ enum: ['ok', 'degraded'], example: 'ok' })
  status!: 'ok' | 'degraded';

  @ApiProperty({ enum: ['sentinel-api', 'sentinel-worker'], example: 'sentinel-api' })
  service!: 'sentinel-api' | 'sentinel-worker';

  @ApiProperty({ enum: ['v1'], example: 'v1' })
  apiVersion!: 'v1';

  @ApiProperty({ example: '2026-12-28T07:00:00.000Z' })
  timestampUtc!: string;

  @ApiProperty({ isArray: true, enum: DOMAIN_MODULES, example: DOMAIN_MODULES })
  modules!: readonly DomainModuleName[];
}

@ApiTags('System')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOkResponse({ type: HealthStatusDto, description: 'API health and registered module list' })
  getHealth(): HealthStatusResponse {
    return this.healthService.getHealth();
  }
}
