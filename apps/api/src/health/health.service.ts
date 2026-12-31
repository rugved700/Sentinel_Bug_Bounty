import { Injectable } from '@nestjs/common';
import { DOMAIN_MODULES, HealthStatusResponse } from '@sentinel/contracts';
import { nowUtcIso } from '@sentinel/domain';

@Injectable()
export class HealthService {
  getHealth(): HealthStatusResponse {
    return {
      status: 'ok',
      service: 'sentinel-api',
      apiVersion: 'v1',
      timestampUtc: nowUtcIso(),
      modules: DOMAIN_MODULES,
    };
  }
}
