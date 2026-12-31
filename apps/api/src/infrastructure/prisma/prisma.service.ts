import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { redactSensitiveText } from '../http/safe-exception.filter';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    if (process.env.DB_CONNECT_ON_BOOT === 'true') {
      await this.$connect();
      this.logger.log('Connected to PostgreSQL');
      return;
    }

    const isTestOrMemory =
      Boolean(process.env.JEST_WORKER_ID) ||
      process.env.NODE_ENV === 'test' ||
      process.env.IDENTITY_REPO_DRIVER === 'memory';

    if (isTestOrMemory) {
      return;
    }

    // Non-blocking background warmup so Neon TLS/pool is ready before the first browser request
    this.logger.log('Warming up PostgreSQL connection pool in background…');
    void this.$connect()
      .then(() => {
        this.logger.log('PostgreSQL connection pool warmed up');
      })
      .catch((error: unknown) => {
        const msg = error instanceof Error ? error.message : String(error);
        this.logger.warn(`PostgreSQL background warmup deferred: ${redactSensitiveText(msg)}`);
      });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
