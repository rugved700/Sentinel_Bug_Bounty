import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { probeRedisConnection } from './redis-probe';
import { WorkerModule } from './worker.module';

async function bootstrap(): Promise<void> {
  const logger = new Logger('SentinelWorkerBootstrap');
  const redisHost = process.env.REDIS_HOST ?? 'localhost';
  const redisPort = Number(process.env.REDIS_PORT ?? 6379);
  const redisAvailable = await probeRedisConnection(redisHost, redisPort);

  const appContext = await NestFactory.createApplicationContext(
    WorkerModule.register({ redisAvailable }),
  );

  if (redisAvailable) {
    logger.log(`Project Sentinel worker started and connected to Redis (${redisHost}:${redisPort})`);
  } else {
    logger.warn(
      `Project Sentinel worker started in standby mode (Redis ${redisHost}:${redisPort} unreachable; start Docker Redis when ready)`,
    );
  }

  if (process.env.WORKER_SMOKE_EXIT === 'true') {
    await appContext.close();
    process.exit(0);
  }

  const keepAlive = setInterval(() => {
    // Keep worker event loop alive while awaiting shutdown signals or active queues
  }, 60_000);

  const shutdown = async (signal: string): Promise<void> => {
    logger.log(`Received ${signal}; shutting down Project Sentinel worker`);
    clearInterval(keepAlive);
    await appContext.close();
    process.exit(0);
  };

  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

bootstrap().catch((error: unknown) => {
  const logger = new Logger('SentinelWorkerBootstrap');
  const raw = error instanceof Error ? (error.stack ?? error.message) : String(error);
  const redacted = raw.replace(/\b(postgresql|postgres|rediss?):\/\/[^@\s]+@/gi, '$1://***:***@');
  logger.error('Failed to start Project Sentinel worker', redacted);
  process.exit(1);
});
