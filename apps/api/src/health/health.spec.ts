import { ArgumentsHost, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DOMAIN_MODULES } from '@sentinel/contracts';
import request from 'supertest';
import { AppModule } from '../app.module';
import { configureApp } from '../app.setup';
import {
  SafeHttpExceptionFilter,
  redactSensitiveText,
} from '../infrastructure/http/safe-exception.filter';

describe('Sentinel API health & OpenAPI baseline', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('GET /api/v1/health returns ok status with all 10 domain modules and UTC timestamp', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('sentinel-api');
    expect(response.body.apiVersion).toBe('v1');
    expect(response.body.modules).toEqual(DOMAIN_MODULES);
    expect(response.body.modules).toHaveLength(10);
    expect(typeof response.body.timestampUtc).toBe('string');
    expect(response.body.timestampUtc.endsWith('Z')).toBe(true);
  });

  it('GET /api/docs-json exposes OpenAPI 3 specification containing /api/v1/health', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs-json').expect(200);

    expect(response.body.openapi).toBeDefined();
    expect(response.body.paths).toBeDefined();
    expect(response.body.paths['/api/v1/health']).toBeDefined();
  });

  it('GET /api/v1/unknown-route returns 404 without leaking stack traces', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/unknown-route').expect(404);

    expect(response.body.statusCode).toBe(404);
    expect(response.body.stack).toBeUndefined();
  });

  it('sets baseline OWASP security headers and hides x-powered-by', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
    expect(response.headers['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
    expect(response.headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(response.headers['cross-origin-resource-policy']).toBe('same-origin');
  });

  it('SafeHttpExceptionFilter redacts database credentials and returns generic 500 JSON', () => {
    expect(
      redactSensitiveText(
        'Connection failed for postgresql://neondb_owner:supersecret@ep-demo.neon.tech/neondb',
      ),
    ).toBe('Connection failed for postgresql://***:***@ep-demo.neon.tech/neondb');
    expect(
      redactSensitiveText('postgres://alice:pw@db.local:5432/app'),
    ).toBe('postgres://***:***@db.local:5432/app');
    expect(
      redactSensitiveText('redis://default:redispass@cache.local:6379'),
    ).toBe('redis://***:***@cache.local:6379');
    expect(
      redactSensitiveText('rediss://default:tlspass@cache.cloud:6380'),
    ).toBe('rediss://***:***@cache.cloud:6380');

    const jsonMock = jest.fn();
    const statusMock = jest.fn().mockReturnValue({ json: jsonMock });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status: statusMock }),
      }),
    } as unknown as ArgumentsHost;

    const filter = new SafeHttpExceptionFilter();
    filter.catch(new Error('postgresql://admin:topsecret@db.internal:5432/sentinel'), host);

    expect(statusMock).toHaveBeenCalledWith(500);
    expect(jsonMock).toHaveBeenCalledWith({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'An unexpected error occurred.',
    });
  });
});
