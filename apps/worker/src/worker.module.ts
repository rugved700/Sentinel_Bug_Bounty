import { BullModule } from '@nestjs/bullmq';
import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SystemPingHandler, SystemPingQueueProcessor } from './processors/system-ping.processor';

export interface WorkerModuleOptions {
  redisAvailable: boolean;
}

@Module({})
export class WorkerModule {
  static register(options: WorkerModuleOptions): DynamicModule {
    const imports: DynamicModule['imports'] = [
      ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    ];
    const providers: DynamicModule['providers'] = [SystemPingHandler];

    if (options.redisAvailable) {
      const host = process.env.REDIS_HOST ?? 'localhost';
      const port = Number(process.env.REDIS_PORT ?? 6379);
      imports.push(
        BullModule.forRoot({
          connection: { host, port, maxRetriesPerRequest: null },
        }),
        BullModule.registerQueue({ name: 'sentinel-system' }),
      );
      providers.push(SystemPingQueueProcessor);
    }

    return {
      module: WorkerModule,
      imports,
      providers,
      exports: [SystemPingHandler],
    };
  }
}
