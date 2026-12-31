import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import {
  ADMIN_REASON_HEADER_NAME,
  API_V1_PREFIX,
  CSRF_HEADER_NAME,
} from '@sentinel/contracts';
import type { NextFunction, Request, Response } from 'express';
import { SafeHttpExceptionFilter } from './infrastructure/http/safe-exception.filter';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function isSwaggerEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' || process.env.ENABLE_SWAGGER_DOCS === 'true';
}

export function configureApp(app: INestApplication): void {
  const httpInstance = app.getHttpAdapter().getInstance() as {
    disable?: (setting: string) => void;
    use: (handler: (req: Request, res: Response, next: NextFunction) => void) => void;
  };

  if (typeof httpInstance.disable === 'function') {
    httpInstance.disable('x-powered-by');
  }

  // Baseline OWASP security headers on every API response
  httpInstance.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Reject non-JSON request bodies on write methods (blocks cross-origin <form> login CSRF)
  httpInstance.use((req: Request, res: Response, next: NextFunction) => {
    if (STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
      const contentLengthHeader = req.headers['content-length'];
      const contentLength =
        typeof contentLengthHeader === 'string' ? Number(contentLengthHeader) : 0;
      const hasTransferEncoding = Boolean(req.headers['transfer-encoding']);
      const hasBody = (Number.isFinite(contentLength) && contentLength > 0) || hasTransferEncoding;

      if (hasBody) {
        const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
        const isJson = contentType.split(';')[0]?.trim() === 'application/json';
        if (!isJson) {
          res.status(415).json({
            statusCode: 415,
            error: 'Unsupported Media Type',
            message: 'Content-Type must be application/json.',
          });
          return;
        }
      }
    }
    next();
  });

  // Strict JSON body size cap (64kb) using @nestjs/platform-express built-in helper (no direct express import)
  (app as NestExpressApplication).useBodyParser('json', { limit: '64kb' });

  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', CSRF_HEADER_NAME, ADMIN_REASON_HEADER_NAME],
  });

  app.setGlobalPrefix(API_V1_PREFIX);
  app.useGlobalFilters(new SafeHttpExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  if (isSwaggerEnabled()) {
    const openApiConfig = new DocumentBuilder()
      .setTitle('Project Sentinel API')
      .setDescription(
        'Multi-tenant bug bounty and vulnerability disclosure management platform REST API (v1)',
      )
      .setVersion('1.0')
      .build();

    const document = SwaggerModule.createDocument(app, openApiConfig);
    SwaggerModule.setup('api/docs', app, document);
  }
}
