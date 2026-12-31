import { Test } from '@nestjs/testing';
import { DOMAIN_MODULES } from '@sentinel/contracts';
import { SystemPingHandler } from './system-ping.processor';
import { WorkerModule } from '../worker.module';

describe('@sentinel/worker baseline', () => {
  it('boots cleanly in standby mode when Redis is unavailable', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [WorkerModule.register({ redisAvailable: false })],
    }).compile();

    const handler = moduleRef.get(SystemPingHandler);
    expect(handler).toBeDefined();
    await moduleRef.close();
  });

  it('handles ping idempotently and returns valid sentinel-worker UTC status', () => {
    const handler = new SystemPingHandler();

    const first = handler.handlePing('ping-job-1');
    expect(first.deduplicated).toBe(false);
    expect(first.health.status).toBe('ok');
    expect(first.health.service).toBe('sentinel-worker');
    expect(first.health.apiVersion).toBe('v1');
    expect(first.health.modules).toEqual(DOMAIN_MODULES);
    expect(first.health.timestampUtc.endsWith('Z')).toBe(true);

    const second = handler.handlePing('ping-job-1');
    expect(second.deduplicated).toBe(true);
    expect(second.health).toEqual(first.health);
  });
});
