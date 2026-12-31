import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  ADMIN_REASON_HEADER_NAME,
  CSRF_HEADER_NAME,
  SESSION_COOKIE_NAME,
} from '@sentinel/contracts';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { configureApp } from '../../app.setup';
import { TotpService } from '../identity-access/crypto/totp.service';
import { AuthRateLimiterService } from '../identity-access/guards/auth-rate-limit.guard';
import { AUTH_MAILER_PORT, InMemoryOutboxAuthMailer } from '../identity-access/ports/auth-mailer.port';
import { InMemoryIdentityRepository } from '../identity-access/repositories/in-memory-identity.repository';
import { IDENTITY_REPOSITORY } from '../identity-access/repositories/identity.repository';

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

describe('Day 4: Admin Organization Verification & Dev Outbox Gate', () => {
  let app: INestApplication;
  let mailer: InMemoryOutboxAuthMailer;
  let identityRepo: InMemoryIdentityRepository;
  let totpService: TotpService;
  let rateLimiter: AuthRateLimiterService;
  const originalRepoDriver = process.env.IDENTITY_REPO_DRIVER;
  const originalRateLimitMax = process.env.AUTH_RATE_LIMIT_MAX;
  const originalDevOutbox = process.env.ENABLE_DEV_OUTBOX;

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

  async function enrollAndConfirmMfa(session: TestSession): Promise<void> {
    const enroll = await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/enroll')
      .set('Cookie', session.cookie)
      .set(CSRF_HEADER_NAME, session.csrfToken)
      .expect(200);
    const code = totpService.generateTotpCode(enroll.body.secretBase32 as string);
    await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/confirm')
      .set('Cookie', session.cookie)
      .set(CSRF_HEADER_NAME, session.csrfToken)
      .send({ code })
      .expect(200);
  }

  beforeEach(async () => {
    process.env.IDENTITY_REPO_DRIVER = 'memory';
    process.env.AUTH_RATE_LIMIT_MAX = '200';
    process.env.MFA_ENCRYPTION_KEY = 'day4-mod-test-mfa-encryption-key-with-32-chars!';
    process.env.ENABLE_DEV_OUTBOX = 'false';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    mailer = moduleRef.get<InMemoryOutboxAuthMailer>(AUTH_MAILER_PORT);
    identityRepo = moduleRef.get<InMemoryIdentityRepository>(IDENTITY_REPOSITORY);
    totpService = moduleRef.get(TotpService);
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
    if (originalDevOutbox === undefined) {
      delete process.env.ENABLE_DEV_OUTBOX;
    } else {
      process.env.ENABLE_DEV_OUTBOX = originalDevOutbox;
    }
  });

  it('requires proof submission, platform_operations, MFA, and recorded reason to verify/suspend orgs', async () => {
    const owner = await registerAndLogin('org-owner-d4@example.com');
    const ops = await registerAndLogin('ops-d4@example.com');
    identityRepo.setPlatformOperationsForTest(ops.email, true);

    await enrollAndConfirmMfa(owner);
    const created = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Acme Verify', slug: 'acme-verify', domain: 'verify.example.com' })
      .expect(201);
    const orgId = created.body.id as string;
    expect(created.body.verificationStatus).toBe('PENDING_VERIFICATION');

    // Owner submits verification proof
    const requested = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/verification-request`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({
        verificationContactEmail: 'security@verify.example.com',
        verificationProofNote: 'Domain security contact confirmed for synthetic demo review.',
      })
      .expect(200);
    expect(requested.body.verificationContactEmail).toBe('security@verify.example.com');

    // Non-ops owner cannot self-verify
    await request(app.getHttpServer())
      .post(`/api/v1/admin/organizations/${orgId}/verification`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Attempting self verification')
      .send({ decision: 'VERIFIED' })
      .expect(403);

    // Ops without MFA denied
    await request(app.getHttpServer())
      .get('/api/v1/admin/organizations')
      .set('Cookie', ops.cookie)
      .set(ADMIN_REASON_HEADER_NAME, 'Reviewing pending queue')
      .expect(403);

    await enrollAndConfirmMfa(ops);

    // Ops without reason rejected (400)
    await request(app.getHttpServer())
      .get('/api/v1/admin/organizations')
      .set('Cookie', ops.cookie)
      .expect(400);

    // Malformed UUID rejected cleanly (400)
    await request(app.getHttpServer())
      .post('/api/v1/admin/organizations/not-a-uuid/verification')
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Checking bad org id handling')
      .send({ decision: 'VERIFIED' })
      .expect(400);

    // Ops lists pending orgs
    const queue = await request(app.getHttpServer())
      .get('/api/v1/admin/organizations?status=PENDING_VERIFICATION')
      .set('Cookie', ops.cookie)
      .set(ADMIN_REASON_HEADER_NAME, 'Daily verification review queue')
      .expect(200);
    expect(queue.body.items).toHaveLength(1);
    expect(queue.body.items[0].id).toBe(orgId);

    // Ops verifies org
    const verified = await request(app.getHttpServer())
      .post(`/api/v1/admin/organizations/${orgId}/verification`)
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Domain and contact proof verified')
      .send({ decision: 'VERIFIED' })
      .expect(200);
    expect(verified.body.verificationStatus).toBe('VERIFIED');
    expect(verified.body.verifiedAt).toBeTruthy();

    // Once verified, submitting new verification proof is rejected (400)
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/verification-request`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({
        verificationContactEmail: 'other@verify.example.com',
        verificationProofNote: 'Trying to overwrite verified organization proof note.',
      })
      .expect(400);

    // Ops suspends org -> owner immediately blocked (403)
    await request(app.getHttpServer())
      .post(`/api/v1/admin/organizations/${orgId}/verification`)
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Suspending org for policy review')
      .send({ decision: 'SUSPENDED' })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', owner.cookie)
      .expect(403);

    // Audit log records verification transitions with reasons
    const auditResp = await request(app.getHttpServer())
      .get('/api/v1/admin/audit?limit=50')
      .set('Cookie', ops.cookie)
      .set(ADMIN_REASON_HEADER_NAME, 'Inspecting verification audit events')
      .expect(200);
    const verificationEvents = auditResp.body.items.filter(
      (item: { action: string }) => item.action === 'admin.organization.verification_updated',
    );
    expect(verificationEvents).toHaveLength(2);
  });

  it('keeps /api/v1/auth/dev-outbox fail-closed (404) in prod or when disabled, and requires email', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/dev-outbox?email=a@example.com').expect(404);

    const prevNodeEnv = process.env.NODE_ENV;
    process.env.ENABLE_DEV_OUTBOX = 'true';
    try {
      // Production must stay fail-closed even if ENABLE_DEV_OUTBOX is mistakenly true
      process.env.NODE_ENV = 'production';
      await request(app.getHttpServer())
        .get('/api/v1/auth/dev-outbox?email=devoutbox@example.com')
        .expect(404);

      process.env.NODE_ENV = 'test';
      await request(app.getHttpServer()).get('/api/v1/auth/dev-outbox').expect(400);

      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: 'devoutbox@example.com', password: 'StrongPassword!2026' })
        .expect(202);

      const enabledResp = await request(app.getHttpServer())
        .get('/api/v1/auth/dev-outbox?email=devoutbox@example.com')
        .expect(200);
      expect(enabledResp.body.item.kind).toBe('EMAIL_VERIFICATION');
      expect(enabledResp.body.item.to).toBe('devoutbox@example.com');
    } finally {
      if (prevNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prevNodeEnv;
      }
    }
  });

  it('bounds /api/v1/admin/organizations results using limit parameter', async () => {
    const owner = await registerAndLogin('limit-owner@example.com');
    const ops = await registerAndLogin('limit-ops@example.com');
    identityRepo.setPlatformOperationsForTest(ops.email, true);
    await enrollAndConfirmMfa(owner);
    await enrollAndConfirmMfa(ops);

    await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Org One', slug: 'org-one-limit', domain: 'one.example.com' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Org Two', slug: 'org-two-limit', domain: 'two.example.com' })
      .expect(201);

    const limited = await request(app.getHttpServer())
      .get('/api/v1/admin/organizations?limit=1')
      .set('Cookie', ops.cookie)
      .set(ADMIN_REASON_HEADER_NAME, 'Testing bounded admin org queue')
      .expect(200);
    expect(limited.body.items).toHaveLength(1);
  });
});
