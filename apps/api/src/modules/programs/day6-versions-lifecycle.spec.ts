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
import { ASSET_VERIFICATION_PROBER_PORT } from './ports/asset-verification-prober.port';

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
  throw new Error('Session cookie missing');
}

describe('Day 6: Immutable Program Versions, Review, Publish, Pause, Close', () => {
  let app: INestApplication;
  let mailer: InMemoryOutboxAuthMailer;
  let identityRepo: InMemoryIdentityRepository;
  let totpService: TotpService;
  let rateLimiter: AuthRateLimiterService;
  const originalRepoDriver = process.env.IDENTITY_REPO_DRIVER;
  const originalRateLimitMax = process.env.AUTH_RATE_LIMIT_MAX;

  const mockProber = {
    checkDnsTxt: async () => ({ verified: true, detail: 'Matched TXT.' }),
    checkHttpFile: async () => ({ verified: true, detail: 'Matched HTTP.' }),
  };

  async function registerAndLogin(email: string, password = 'StrongPassword!2026'): Promise<TestSession> {
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({ email, password }).expect(202);
    const msg = [...mailer.getDispatchedMessages()]
      .reverse()
      .find((m) => m.kind === 'EMAIL_VERIFICATION' && m.to === email.toLowerCase());
    await request(app.getHttpServer()).post('/api/v1/auth/verify-email').send({ token: msg!.token }).expect(200);
    const loginResp = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password }).expect(200);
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
    process.env.MFA_ENCRYPTION_KEY = 'day6-test-mfa-encryption-key-with-32-plus-chars!';

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ASSET_VERIFICATION_PROBER_PORT)
      .useValue(mockProber)
      .compile();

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
    if (app) await app.close();
    if (originalRepoDriver === undefined) delete process.env.IDENTITY_REPO_DRIVER;
    else process.env.IDENTITY_REPO_DRIVER = originalRepoDriver;
    if (originalRateLimitMax === undefined) delete process.env.AUTH_RATE_LIMIT_MAX;
    else process.env.AUTH_RATE_LIMIT_MAX = originalRateLimitMax;
  });

  it('keeps old versions immutable and enforces public review, private publish, pause/resume, and terminal close', async () => {
    const owner = await registerAndLogin('d6-owner@example.com');
    const ops = await registerAndLogin('d6-ops@example.com');
    const analyst = await registerAndLogin('d6-analyst@example.com');
    identityRepo.setPlatformOperationsForTest(ops.email, true);
    await enrollAndConfirmMfa(owner);
    await enrollAndConfirmMfa(ops);

    const orgResp = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Acme Day 6', slug: 'acme-day6', domain: 'acme-d6.example.com' })
      .expect(201);
    const orgId = orgResp.body.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ email: analyst.email, role: 'triage_analyst' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/organizations/${orgId}/verification`)
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Verified org for Day 6 tests')
      .send({ decision: 'VERIFIED' })
      .expect(200);

    // PUBLIC program lifecycle
    const pubProg = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Public VDP', slug: 'public-vdp-d6', visibility: 'PUBLIC' })
      .expect(201);
    const pubId = pubProg.body.id as string;

    const asset1 = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/assets`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ assetType: 'DOMAIN', identifier: 'app.acme-d6.example.com', inScope: true })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/assets/${asset1.body.id}/verify`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ method: 'DNS_TXT' })
      .expect(200);

    // Cannot submit for review without at least one version
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/submit-review`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .expect(400);

    // Analyst cannot create a version
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/versions`)
      .set('Cookie', analyst.cookie)
      .set(CSRF_HEADER_NAME, analyst.csrfToken)
      .send({
        scopeSummary: 'Scope v1 summary text.',
        exclusions: 'No DoS or phishing attacks.',
        rules: 'Follow responsible disclosure rules.',
        safeHarborText: 'Good faith research is authorized.',
        rewardPolicy: 'VDP recognition only in v1.',
      })
      .expect(403);

    // Create v1
    const v1 = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/versions`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({
        scopeSummary: 'Initial scope v1 summary.',
        exclusions: 'No DoS or phishing attacks in v1.',
        rules: 'Follow responsible disclosure rules v1.',
        safeHarborText: 'Good faith research authorized in v1.',
        rewardPolicy: 'VDP recognition only in v1.',
      })
      .expect(201);
    expect(v1.body.versionNumber).toBe(1);
    expect(v1.body.scopeSnapshot).toHaveLength(1);

    // Direct publish of PUBLIC program blocked (400)
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/publish`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .expect(400);

    // Add second asset and create v2 -> v1 must stay completely unchanged!
    const asset2 = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/assets`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ assetType: 'API', identifier: 'api.acme-d6.example.com', inScope: true })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/assets/${asset2.body.id}/verify`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ method: 'DNS_TXT' })
      .expect(200);

    const v2 = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/versions`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({
        scopeSummary: 'Expanded scope v2 with API.',
        exclusions: 'No DoS, phishing, or social engineering v2.',
        rules: 'Follow responsible disclosure rules v2.',
        safeHarborText: 'Good faith research authorized in v2.',
        rewardPolicy: 'Bounty tracking enabled in v2.',
      })
      .expect(201);
    expect(v2.body.versionNumber).toBe(2);
    expect(v2.body.scopeSnapshot).toHaveLength(2);

    const v1Reloaded = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/programs/${pubId}/versions/1`)
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(v1Reloaded.body).toEqual(v1.body);

    // Submit public program for review -> owner cannot self-approve
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/submit-review`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/admin/programs/${pubId}/review`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Trying to self approve public program')
      .send({ decision: 'APPROVE_PUBLISH' })
      .expect(403);

    // Ops rejects to DRAFT -> reason recorded
    const rejected = await request(app.getHttpServer())
      .post(`/api/v1/admin/programs/${pubId}/review`)
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Please clarify safe harbor wording')
      .send({ decision: 'REJECT_TO_DRAFT' })
      .expect(200);
    expect(rejected.body.status).toBe('DRAFT');
    expect(rejected.body.reviewDecisionReason).toBe('Please clarify safe harbor wording');

    // Re-submit & approve publish
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/submit-review`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .expect(200);
    const approved = await request(app.getHttpServer())
      .post(`/api/v1/admin/programs/${pubId}/review`)
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'All scope rules verified and approved')
      .send({ decision: 'APPROVE_PUBLISH' })
      .expect(200);
    expect(approved.body.status).toBe('PUBLISHED');
    expect(approved.body.publishedAt).toBeTruthy();

    // Pause -> revoke asset -> resume blocked -> re-verify -> resume allowed -> close terminal
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/pause`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/assets/${asset2.body.id}/verification`)
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Temporary ownership recheck required')
      .send({ decision: 'REVOKED' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/publish`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/assets/${asset2.body.id}/verify`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ method: 'DNS_TXT' })
      .expect(200);

    const resumed = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/publish`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .expect(200);
    expect(resumed.body.status).toBe('PUBLISHED');

    const closed = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/close`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .expect(200);
    expect(closed.body.status).toBe('CLOSED');

    // Closed program blocks new versions and reopening
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/publish`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .expect(400);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${pubId}/versions`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({
        scopeSummary: 'Should fail after close.',
        exclusions: 'Should fail after close.',
        rules: 'Should fail after close.',
        safeHarborText: 'Should fail after close.',
        rewardPolicy: 'Should fail after close.',
      })
      .expect(400);
  });

  it('rejects invalid version numbers, blocks version activation on revoked-asset published programs, blocks verifying closed programs, and blocks switching published visibility via PATCH', async () => {
    const owner = await registerAndLogin('d6-hard-owner@example.com');
    const ops = await registerAndLogin('d6-hard-ops@example.com');
    identityRepo.setPlatformOperationsForTest(ops.email, true);
    await enrollAndConfirmMfa(owner);
    await enrollAndConfirmMfa(ops);

    const orgResp = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Hardening D6', slug: 'hardening-d6', domain: 'hard-d6.example.com' })
      .expect(201);
    const orgId = orgResp.body.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/admin/organizations/${orgId}/verification`)
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Verified org for Day 6 security checks')
      .send({ decision: 'VERIFIED' })
      .expect(200);

    // Malformed admin review UUID returns 400
    await request(app.getHttpServer())
      .post('/api/v1/admin/programs/not-a-uuid/review')
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Testing malformed program UUID')
      .send({ decision: 'APPROVE_PUBLISH' })
      .expect(400);

    const privProg = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Private D6', slug: 'private-d6-hard', visibility: 'PRIVATE' })
      .expect(201);
    const programId = privProg.body.id as string;

    // Invalid version numbers
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/programs/${programId}/versions/abc`)
      .set('Cookie', owner.cookie)
      .expect(400);
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/programs/${programId}/versions/0`)
      .set('Cookie', owner.cookie)
      .expect(400);
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/programs/${programId}/versions/99`)
      .set('Cookie', owner.cookie)
      .expect(404);

    const asset = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ assetType: 'DOMAIN', identifier: 'priv-d6.example.com', inScope: true })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets/${asset.body.id}/verify`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ method: 'DNS_TXT' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/versions`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({
        scopeSummary: 'Private v1 scope summary.',
        exclusions: 'No DoS or phishing attacks.',
        rules: 'Follow responsible disclosure rules.',
        safeHarborText: 'Authorized good faith research.',
        rewardPolicy: 'Private bounty policy text.',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/publish`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .expect(200);

    // Switching a PUBLISHED PRIVATE program to PUBLIC via PATCH must fail (400)
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}/programs/${programId}`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ visibility: 'PUBLIC' })
      .expect(400);

    // Revoking asset blocks creating a new active version on a PUBLISHED program
    await request(app.getHttpServer())
      .post(`/api/v1/admin/assets/${asset.body.id}/verification`)
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Revoked for ownership recheck')
      .send({ decision: 'REVOKED' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/versions`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({
        scopeSummary: 'Blocked v2 while asset revoked.',
        exclusions: 'No DoS or phishing attacks.',
        rules: 'Follow responsible disclosure rules.',
        safeHarborText: 'Authorized good faith research.',
        rewardPolicy: 'Private bounty policy text.',
      })
      .expect(400);

    // Close program -> verifying assets on a CLOSED program is blocked (400)
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/close`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets/${asset.body.id}/verify`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ method: 'DNS_TXT' })
      .expect(400);
  });
});
