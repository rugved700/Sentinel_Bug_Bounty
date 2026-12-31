import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CSRF_HEADER_NAME, SESSION_COOKIE_NAME } from '@sentinel/contracts';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { configureApp } from '../../app.setup';
import { AuthRateLimiterService } from '../identity-access/guards/auth-rate-limit.guard';
import { AUTH_MAILER_PORT, InMemoryOutboxAuthMailer } from '../identity-access/ports/auth-mailer.port';

interface TestSession {
  email: string;
  cookie: string;
  csrfToken: string;
}

function extractSessionCookie(header: string | string[] | undefined): string {
  const cookies = Array.isArray(header) ? header : header ? [header] : [];
  for (const cookie of cookies) {
    const first = cookie.split(';')[0] ?? '';
    if (first.startsWith(`${SESSION_COOKIE_NAME}=`)) {
      return first;
    }
  }
  throw new Error('Session cookie missing from Set-Cookie header');
}

describe('Day 4: Researcher Profiles (public/private field separation)', () => {
  let app: INestApplication;
  let mailer: InMemoryOutboxAuthMailer;
  let rateLimiter: AuthRateLimiterService;
  const originalRepoDriver = process.env.IDENTITY_REPO_DRIVER;
  const originalRateLimitMax = process.env.AUTH_RATE_LIMIT_MAX;

  async function registerAndLogin(email: string, password = 'StrongPassword!2026'): Promise<TestSession> {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password })
      .expect(202);

    const msg = [...mailer.getDispatchedMessages()]
      .reverse()
      .find((m) => m.kind === 'EMAIL_VERIFICATION' && m.to === email.toLowerCase());
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: msg!.token })
      .expect(200);

    const loginResp = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);

    return {
      email: email.toLowerCase(),
      cookie: extractSessionCookie(loginResp.headers['set-cookie']),
      csrfToken: loginResp.body.csrfToken as string,
    };
  }

  beforeEach(async () => {
    process.env.IDENTITY_REPO_DRIVER = 'memory';
    process.env.AUTH_RATE_LIMIT_MAX = '200';
    process.env.MFA_ENCRYPTION_KEY = 'day4-test-mfa-encryption-key-with-32-plus-chars!';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    mailer = moduleRef.get<InMemoryOutboxAuthMailer>(AUTH_MAILER_PORT);
    rateLimiter = moduleRef.get(AuthRateLimiterService);
  });

  afterEach(async () => {
    rateLimiter.reset();
    if (app) {
      await app.close();
    }
    if (originalRepoDriver === undefined) {
      delete process.env.IDENTITY_REPO_DRIVER;
    } else {
      process.env.IDENTITY_REPO_DRIVER = originalRepoDriver;
    }
    if (originalRateLimitMax === undefined) {
      delete process.env.AUTH_RATE_LIMIT_MAX;
    } else {
      process.env.AUTH_RATE_LIMIT_MAX = originalRateLimitMax;
    }
  });

  it('requires auth and CSRF for profile edits and strictly separates public vs private fields', async () => {
    await request(app.getHttpServer()).get('/api/v1/researchers/me/profile').expect(401);

    const alice = await registerAndLogin('alice-researcher@example.com');
    const bob = await registerAndLogin('bob-researcher@example.com');

    // Empty initially
    const initial = await request(app.getHttpServer())
      .get('/api/v1/researchers/me/profile')
      .set('Cookie', alice.cookie)
      .expect(200);
    expect(initial.body.profile).toBeNull();

    // Missing CSRF rejected
    await request(app.getHttpServer())
      .put('/api/v1/researchers/me/profile')
      .set('Cookie', alice.cookie)
      .send({ handle: 'alice_sec', displayName: 'Alice Sec' })
      .expect(403);

    // Unsafe URL rejected
    await request(app.getHttpServer())
      .put('/api/v1/researchers/me/profile')
      .set('Cookie', alice.cookie)
      .set(CSRF_HEADER_NAME, alice.csrfToken)
      .send({
        handle: 'alice_sec',
        displayName: 'Alice Sec',
        websiteUrl: 'javascript:alert(1)',
      })
      .expect(400);

    // Reserved handle rejected
    await request(app.getHttpServer())
      .put('/api/v1/researchers/me/profile')
      .set('Cookie', alice.cookie)
      .set(CSRF_HEADER_NAME, alice.csrfToken)
      .send({ handle: 'admin', displayName: 'Fake Admin' })
      .expect(400);

    // Valid upsert stores both public and private fields
    const saved = await request(app.getHttpServer())
      .put('/api/v1/researchers/me/profile')
      .set('Cookie', alice.cookie)
      .set(CSRF_HEADER_NAME, alice.csrfToken)
      .send({
        handle: 'Alice_Sec',
        displayName: 'Alice Researcher',
        bio: 'Web and API security researcher',
        websiteUrl: 'https://alice.example.com',
        isPublic: true,
        legalName: 'Alice Private Legal',
        countryCode: 'in',
        payoutContactEmail: 'alice-payout@example.com',
        taxResidenceNote: 'Synthetic demo note',
      })
      .expect(200);
    expect(saved.headers['cache-control']).toBe('no-store');
    expect(saved.headers['pragma']).toBe('no-cache');
    expect(saved.body.handle).toBe('alice_sec');
    expect(saved.body.legalName).toBe('Alice Private Legal');
    expect(saved.body.countryCode).toBe('IN');

    // Public endpoint returns ONLY allowlisted public fields (zero private PII/userId/email)
    const publicResp = await request(app.getHttpServer())
      .get('/api/v1/researchers/public/alice_sec')
      .expect(200);
    expect(Object.keys(publicResp.body).sort()).toEqual([
      'bio',
      'createdAt',
      'displayName',
      'handle',
      'websiteUrl',
    ]);
    expect(publicResp.body.legalName).toBeUndefined();
    expect(publicResp.body.countryCode).toBeUndefined();
    expect(publicResp.body.payoutContactEmail).toBeUndefined();
    expect(publicResp.body.taxResidenceNote).toBeUndefined();
    expect(publicResp.body.userId).toBeUndefined();
    expect(publicResp.body.email).toBeUndefined();

    // Duplicate handle across different user rejected with 409
    await request(app.getHttpServer())
      .put('/api/v1/researchers/me/profile')
      .set('Cookie', bob.cookie)
      .set(CSRF_HEADER_NAME, bob.csrfToken)
      .send({ handle: 'alice_sec', displayName: 'Bob Copycat' })
      .expect(409);

    // Switching profile to private returns identical 404 as unknown handle
    await request(app.getHttpServer())
      .put('/api/v1/researchers/me/profile')
      .set('Cookie', alice.cookie)
      .set(CSRF_HEADER_NAME, alice.csrfToken)
      .send({ handle: 'alice_sec', displayName: 'Alice Researcher', isPublic: false })
      .expect(200);

    const hiddenResp = await request(app.getHttpServer())
      .get('/api/v1/researchers/public/alice_sec')
      .expect(404);
    const missingResp = await request(app.getHttpServer())
      .get('/api/v1/researchers/public/does_not_exist')
      .expect(404);
    expect(hiddenResp.body.message).toBe(missingResp.body.message);
  });

  it('rejects control characters and private-IP URLs, and rate-limits public profile lookups', async () => {
    const alice = await registerAndLogin('hardening-researcher@example.com');

    await request(app.getHttpServer())
      .put('/api/v1/researchers/me/profile')
      .set('Cookie', alice.cookie)
      .set(CSRF_HEADER_NAME, alice.csrfToken)
      .send({
        handle: 'clean_handle',
        displayName: 'Bad\u0000Name',
      })
      .expect(400);

    await request(app.getHttpServer())
      .put('/api/v1/researchers/me/profile')
      .set('Cookie', alice.cookie)
      .set(CSRF_HEADER_NAME, alice.csrfToken)
      .send({
        handle: 'clean_handle',
        displayName: 'Clean Name',
        legalName: 'Escape\u001bLegal',
      })
      .expect(400);

    await request(app.getHttpServer())
      .put('/api/v1/researchers/me/profile')
      .set('Cookie', alice.cookie)
      .set(CSRF_HEADER_NAME, alice.csrfToken)
      .send({
        handle: 'clean_handle',
        displayName: 'Clean Name',
        websiteUrl: 'https://127.0.0.1/test',
      })
      .expect(400);

    const prevMax = process.env.AUTH_RATE_LIMIT_MAX;
    process.env.AUTH_RATE_LIMIT_MAX = '2';
    rateLimiter.reset();
    try {
      await request(app.getHttpServer()).get('/api/v1/researchers/public/unknown_one').expect(404);
      await request(app.getHttpServer()).get('/api/v1/researchers/public/unknown_two').expect(404);
      const limited = await request(app.getHttpServer())
        .get('/api/v1/researchers/public/unknown_three')
        .expect(429);
      expect(limited.headers['retry-after']).toBeDefined();
    } finally {
      rateLimiter.reset();
      if (prevMax === undefined) {
        delete process.env.AUTH_RATE_LIMIT_MAX;
      } else {
        process.env.AUTH_RATE_LIMIT_MAX = prevMax;
      }
    }
  });
});
