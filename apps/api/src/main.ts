import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp, isSwaggerEnabled } from './app.setup';
import { redactSensitiveText } from './infrastructure/http/safe-exception.filter';

async function bootstrap(): Promise<void> {
  const logger = new Logger('SentinelApiBootstrap');
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  configureApp(app);

  const port = Number(process.env.API_PORT ?? 4000);
  await app.listen(port);
  logger.log(`Project Sentinel API listening on http://localhost:${port}/api/v1`);
  if (isSwaggerEnabled()) {
    logger.log(`OpenAPI docs available at http://localhost:${port}/api/docs`);
  }
}

bootstrap().catch((error: unknown) => {
  const logger = new Logger('SentinelApiBootstrap');
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  logger.error('Failed to start Project Sentinel API', redactSensitiveText(detail));
  process.exit(1);
});
