import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { DOMAIN_MODULES, HealthStatusResponse } from '@sentinel/contracts';
import { nowUtcIso } from '@sentinel/domain';
import { Job } from 'bullmq';

export interface PingResult {
  deduplicated: boolean;
  health: HealthStatusResponse;
}

const MAX_TRACKED_JOBS = 5_000;

@Injectable()
export class SystemPingHandler {
  private readonly logger = new Logger(SystemPingHandler.name);
  private readonly processedJobIds = new Map<string, HealthStatusResponse>();

  handlePing(jobId: string): PingResult {
    const existing = this.processedJobIds.get(jobId);
    if (existing) {
      this.logger.log(`Skipped duplicate system ping job: ${jobId}`);
      return { deduplicated: true, health: existing };
    }

    if (this.processedJobIds.size >= MAX_TRACKED_JOBS) {
      const oldestKey = this.processedJobIds.keys().next().value;
      if (oldestKey !== undefined) {
        this.processedJobIds.delete(oldestKey);
      }
    }

    const health: HealthStatusResponse = {
      status: 'ok',
      service: 'sentinel-worker',
      apiVersion: 'v1',
      timestampUtc: nowUtcIso(),
      modules: DOMAIN_MODULES,
    };
    this.processedJobIds.set(jobId, health);
    return { deduplicated: false, health };
  }
}

@Processor('sentinel-system')
export class SystemPingQueueProcessor extends WorkerHost {
  constructor(private readonly pingHandler: SystemPingHandler) {
    super();
  }

  async process(job: Job): Promise<PingResult> {
    return this.pingHandler.handlePing(String(job.id ?? 'unknown'));
  }
}
