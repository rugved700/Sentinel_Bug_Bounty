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
import { InMemoryOrganizationRepository } from './repositories/in-memory-organization.repository';
import { ORGANIZATION_REPOSITORY } from './repositories/organization.repository';

interface TestSession {
  email: string;
  cookie: string;
  csrfToken: string;
  mfaSecret?: string;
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

describe('Day 3: TOTP MFA, Organizations RBAC, Cross-Tenant & Audit API', () => {
  let app: INestApplication;
  let mailer: InMemoryOutboxAuthMailer;
  let identityRepo: InMemoryIdentityRepository;
  let orgRepo: InMemoryOrganizationRepository;
  let totpService: TotpService;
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
    if (!msg) {
      throw new Error(`Missing verification token for ${email}`);
    }
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: msg.token })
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

  async function enrollAndConfirmMfa(session: TestSession, stepOffset = 0): Promise<string> {
    const enroll = await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/enroll')
      .set('Cookie', session.cookie)
      .set(CSRF_HEADER_NAME, session.csrfToken)
      .expect(200);

    const secret = enroll.body.secretBase32 as string;
    const step = totpService.getTimeStep() + stepOffset;
    const code = totpService.generateTotpCodeForStep(secret, step);

    await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/confirm')
      .set('Cookie', session.cookie)
      .set(CSRF_HEADER_NAME, session.csrfToken)
      .send({ code })
      .expect(200);

    session.mfaSecret = secret;
    return code;
  }

  beforeEach(async () => {
    process.env.IDENTITY_REPO_DRIVER = 'memory';
    process.env.AUTH_RATE_LIMIT_MAX = '200';
    process.env.MFA_ENCRYPTION_KEY = 'day3-test-mfa-encryption-key-with-32-plus-chars!';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    mailer = moduleRef.get<InMemoryOutboxAuthMailer>(AUTH_MAILER_PORT);
    identityRepo = moduleRef.get<InMemoryIdentityRepository>(IDENTITY_REPOSITORY);
    orgRepo = moduleRef.get<InMemoryOrganizationRepository>(ORGANIZATION_REPOSITORY);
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
  });

  it('enforces MFA enrollment, replay rejection, and step-up verification on fresh login', async () => {
    const owner = await registerAndLogin('mfa-owner@example.com');

    // Blocked without MFA
    await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Acme Security', slug: 'acme-security', domain: 'acme.example.com' })
      .expect(403);

    // Enroll + confirm MFA
    const firstCode = await enrollAndConfirmMfa(owner, -1);

    // Confirming again or replaying the exact same code fails
    await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/verify')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ code: firstCode })
      .expect(400);

    // Now creating organization succeeds
    const created = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Acme Security', slug: 'acme-security', domain: 'acme.example.com' })
      .expect(201);
    const orgId = created.body.id as string;

    // Fresh login loses session-level MFA verification until /mfa/verify is completed
    const relogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: owner.email, password: 'StrongPassword!2026' })
      .expect(200);
    expect(relogin.body.user.mfaEnabled).toBe(true);
    expect(relogin.body.user.mfaVerifiedInSession).toBe(false);

    const newCookie = extractSessionCookie(relogin.headers['set-cookie']);
    const newCsrf = relogin.body.csrfToken as string;

    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}`)
      .set('Cookie', newCookie)
      .set(CSRF_HEADER_NAME, newCsrf)
      .send({ name: 'Acme Updated' })
      .expect(403);

    // Verify with next TOTP step
    const nextCode = totpService.generateTotpCodeForStep(
      owner.mfaSecret!,
      totpService.getTimeStep(),
    );
    await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/verify')
      .set('Cookie', newCookie)
      .set(CSRF_HEADER_NAME, newCsrf)
      .send({ code: nextCode })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}`)
      .set('Cookie', newCookie)
      .set(CSRF_HEADER_NAME, newCsrf)
      .send({ name: 'Acme Updated' })
      .expect(200);
  });

  it('blocks cross-tenant access and IDOR across organizations', async () => {
    const ownerA = await registerAndLogin('owner-a@example.com');
    const ownerB = await registerAndLogin('owner-b@example.com');
    await enrollAndConfirmMfa(ownerA);
    await enrollAndConfirmMfa(ownerB);

    const orgAResp = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', ownerA.cookie)
      .set(CSRF_HEADER_NAME, ownerA.csrfToken)
      .send({ name: 'Org Alpha', slug: 'org-alpha', domain: 'alpha.example.com' })
      .expect(201);
    const orgBResp = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', ownerB.cookie)
      .set(CSRF_HEADER_NAME, ownerB.csrfToken)
      .send({ name: 'Org Beta', slug: 'org-beta', domain: 'beta.example.com' })
      .expect(201);

    const orgAId = orgAResp.body.id as string;
    const orgBId = orgBResp.body.id as string;

    const membersB = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgBId}/members`)
      .set('Cookie', ownerB.cookie)
      .expect(200);
    const orgBMembershipId = membersB.body.items[0].id as string;

    // List returns ONLY Org A for Owner A
    const listA = await request(app.getHttpServer())
      .get('/api/v1/organizations')
      .set('Cookie', ownerA.cookie)
      .expect(200);
    expect(listA.body.items).toHaveLength(1);
    expect(listA.body.items[0].id).toBe(orgAId);

    // Owner A blocked from every Org B endpoint (even trying to spoof x-organization-id header)
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgBId}`)
      .set('Cookie', ownerA.cookie)
      .set('x-organization-id', orgAId)
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgBId}`)
      .set('Cookie', ownerA.cookie)
      .set(CSRF_HEADER_NAME, ownerA.csrfToken)
      .send({ name: 'Hijacked' })
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgBId}/members`)
      .set('Cookie', ownerA.cookie)
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgBId}/members`)
      .set('Cookie', ownerA.cookie)
      .set(CSRF_HEADER_NAME, ownerA.csrfToken)
      .send({ email: 'owner-a@example.com', role: 'owner_admin' })
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgBId}/members/${orgBMembershipId}`)
      .set('Cookie', ownerA.cookie)
      .set(CSRF_HEADER_NAME, ownerA.csrfToken)
      .send({ status: 'REVOKED' })
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgBId}/audit`)
      .set('Cookie', ownerA.cookie)
      .expect(403);

    // Cross-tenant IDOR: passing Org B membershipId under Org A route fails (404)
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgAId}/members/${orgBMembershipId}`)
      .set('Cookie', ownerA.cookie)
      .set(CSRF_HEADER_NAME, ownerA.csrfToken)
      .send({ status: 'REVOKED' })
      .expect(404);
  });

  it('enforces wrong-role denials, MFA for reward_approver, revocation, and last-owner protection', async () => {
    const owner = await registerAndLogin('rbac-owner@example.com');
    const pm = await registerAndLogin('rbac-pm@example.com');
    const analyst = await registerAndLogin('rbac-analyst@example.com');
    const approver = await registerAndLogin('rbac-approver@example.com');
    const outsider = await registerAndLogin('rbac-outsider@example.com');
    await enrollAndConfirmMfa(owner);

    const orgResp = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'RBAC Org', slug: 'rbac-org', domain: 'rbac.example.com' })
      .expect(201);
    const orgId = orgResp.body.id as string;

    // Add members
    const pmMember = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ email: pm.email, role: 'program_manager' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ email: analyst.email, role: 'triage_analyst' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ email: approver.email, role: 'reward_approver' })
      .expect(201);

    // Outsider researcher denied everywhere
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', outsider.cookie)
      .expect(403);

    // triage_analyst: read org OK, everything else denied
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', analyst.cookie)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/members`)
      .set('Cookie', analyst.cookie)
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}`)
      .set('Cookie', analyst.cookie)
      .set(CSRF_HEADER_NAME, analyst.csrfToken)
      .send({ name: 'Nope' })
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/audit`)
      .set('Cookie', analyst.cookie)
      .expect(403);

    // program_manager: read org & list members OK, update/manage/audit denied
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/members`)
      .set('Cookie', pm.cookie)
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ name: 'PM Nope' })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ email: outsider.email, role: 'triage_analyst' })
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/audit`)
      .set('Cookie', pm.cookie)
      .expect(403);

    // reward_approver requires verified MFA even for org:read
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', approver.cookie)
      .expect(403);
    await enrollAndConfirmMfa(approver);
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', approver.cookie)
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}`)
      .set('Cookie', approver.cookie)
      .set(CSRF_HEADER_NAME, approver.csrfToken)
      .send({ name: 'Approver Nope' })
      .expect(403);

    // Last owner_admin cannot revoke or demote themselves
    const members = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/members`)
      .set('Cookie', owner.cookie)
      .expect(200);
    const ownerMembership = members.body.items.find(
      (item: { email: string }) => item.email === owner.email,
    );
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}/members/${ownerMembership.id}`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ status: 'REVOKED' })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}/members/${ownerMembership.id}`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ role: 'program_manager' })
      .expect(400);

    // Revoking PM immediately removes access
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}/members/${pmMember.body.id}`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ status: 'REVOKED' })
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', pm.cookie)
      .expect(403);
  });

  it('requires platform_operations, verified MFA, and X-Admin-Reason for /api/v1/admin/audit', async () => {
    const regularUser = await registerAndLogin('normal@example.com');
    const opsUser = await registerAndLogin('ops@example.com');
    identityRepo.setPlatformOperationsForTest(opsUser.email, true);

    await enrollAndConfirmMfa(regularUser);
    await request(app.getHttpServer())
      .get('/api/v1/admin/audit')
      .set('Cookie', regularUser.cookie)
      .set(ADMIN_REASON_HEADER_NAME, 'Legitimate looking reason')
      .expect(403);

    // Ops without MFA blocked
    await request(app.getHttpServer())
      .get('/api/v1/admin/audit')
      .set('Cookie', opsUser.cookie)
      .set(ADMIN_REASON_HEADER_NAME, 'Investigating alert #101')
      .expect(403);

    await enrollAndConfirmMfa(opsUser);

    // Missing or too-short reason blocked (400)
    await request(app.getHttpServer())
      .get('/api/v1/admin/audit')
      .set('Cookie', opsUser.cookie)
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/admin/audit')
      .set('Cookie', opsUser.cookie)
      .set(ADMIN_REASON_HEADER_NAME, 'short')
      .expect(400);

    // Valid MFA + reason succeeds and records admin.audit.read event
    const auditResp = await request(app.getHttpServer())
      .get('/api/v1/admin/audit')
      .set('Cookie', opsUser.cookie)
      .set(ADMIN_REASON_HEADER_NAME, 'Investigating alert #101')
      .expect(200);

    const readEvent = auditResp.body.items.find(
      (item: { action: string; reason: string | null }) => item.action === 'admin.audit.read',
    );
    expect(readEvent).toBeDefined();
    expect(readEvent.reason).toBe('Investigating alert #101');
  });

  it('rejects malformed org UUIDs with 400, blocks suspended orgs, prevents upsert owner demotion, and sets no-cache headers', async () => {
    const owner = await registerAndLogin('hardening-owner@example.com');
    await enrollAndConfirmMfa(owner);

    // Invalid UUID must return 400 before DB query (not 500)
    await request(app.getHttpServer())
      .get('/api/v1/organizations/not-a-uuid')
      .set('Cookie', owner.cookie)
      .expect(400);

    const created = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Hardening Org', slug: 'hardening-org', domain: 'hardening.example.com' })
      .expect(201);
    expect(created.headers['cache-control']).toBe('no-store');
    expect(created.headers['pragma']).toBe('no-cache');
    const orgId = created.body.id as string;

    const fetched = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(fetched.headers['cache-control']).toBe('no-store');
    expect(fetched.headers['pragma']).toBe('no-cache');

    // Sole owner_admin cannot be silently demoted via POST /members upsert
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ email: owner.email, role: 'triage_analyst' })
      .expect(400);

    // Suspending the org immediately blocks both reads and writes with 403
    orgRepo.setOrganizationStatusForTest(orgId, 'SUSPENDED');
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', owner.cookie)
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Blocked Update' })
      .expect(403);
  });

  it('enforces per-user rate limits on /mfa/enroll and /mfa/verify even with rotating IPs', async () => {
    const user = await registerAndLogin('mfa-ratelimit@example.com');
    const enrollUser = await registerAndLogin('mfa-enroll-limit@example.com');
    await enrollAndConfirmMfa(user);

    const prevMax = process.env.AUTH_RATE_LIMIT_MAX;
    process.env.AUTH_RATE_LIMIT_MAX = '2';
    rateLimiter.reset();
    try {
      // /mfa/verify: 2 failed attempts allowed, 3rd blocked with 429 + Retry-After
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        await request(app.getHttpServer())
          .post('/api/v1/auth/mfa/verify')
          .set('Cookie', user.cookie)
          .set(CSRF_HEADER_NAME, user.csrfToken)
          .set('X-Forwarded-For', `198.51.100.${attempt}`)
          .send({ code: '000000' })
          .expect(400);
      }

      const verifyLimited = await request(app.getHttpServer())
        .post('/api/v1/auth/mfa/verify')
        .set('Cookie', user.cookie)
        .set(CSRF_HEADER_NAME, user.csrfToken)
        .set('X-Forwarded-For', '203.0.113.99')
        .send({ code: '000000' })
        .expect(429);
      expect(verifyLimited.headers['retry-after']).toBeDefined();

      // /mfa/enroll: 2 calls allowed, 3rd blocked with 429 + Retry-After
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        await request(app.getHttpServer())
          .post('/api/v1/auth/mfa/enroll')
          .set('Cookie', enrollUser.cookie)
          .set(CSRF_HEADER_NAME, enrollUser.csrfToken)
          .set('X-Forwarded-For', `198.51.100.${10 + attempt}`)
          .expect(200);
      }

      const enrollLimited = await request(app.getHttpServer())
        .post('/api/v1/auth/mfa/enroll')
        .set('Cookie', enrollUser.cookie)
        .set(CSRF_HEADER_NAME, enrollUser.csrfToken)
        .set('X-Forwarded-For', '203.0.113.100')
        .expect(429);
      expect(enrollLimited.headers['retry-after']).toBeDefined();
    } finally {
      rateLimiter.reset();
      if (prevMax === undefined) {
        delete process.env.AUTH_RATE_LIMIT_MAX;
      } else {
        process.env.AUTH_RATE_LIMIT_MAX = prevMax;
      }
    }
  });

  it('enforces AuthRateLimitGuard on POST /api/v1/organizations (429 + Retry-After)', async () => {
    const owner = await registerAndLogin('org-ratelimit@example.com');
    await enrollAndConfirmMfa(owner);

    const prevMax = process.env.AUTH_RATE_LIMIT_MAX;
    process.env.AUTH_RATE_LIMIT_MAX = '2';
    rateLimiter.reset();
    try {
      await request(app.getHttpServer())
        .post('/api/v1/organizations')
        .set('Cookie', owner.cookie)
        .set(CSRF_HEADER_NAME, owner.csrfToken)
        .send({ name: 'Rate Org One', slug: 'rate-org-one', domain: 'one.example.com' })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/v1/organizations')
        .set('Cookie', owner.cookie)
        .set(CSRF_HEADER_NAME, owner.csrfToken)
        .send({ name: 'Rate Org Two', slug: 'rate-org-two', domain: 'two.example.com' })
        .expect(201);

      const limited = await request(app.getHttpServer())
        .post('/api/v1/organizations')
        .set('Cookie', owner.cookie)
        .set(CSRF_HEADER_NAME, owner.csrfToken)
        .send({ name: 'Rate Org Three', slug: 'rate-org-three', domain: 'three.example.com' })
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
