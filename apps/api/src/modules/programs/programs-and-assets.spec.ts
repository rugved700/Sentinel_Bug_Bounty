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
import {
  ASSET_VERIFICATION_PROBER_PORT,
  AssetProbeResult,
  AssetVerificationProberPort,
} from './ports/asset-verification-prober.port';

interface TestSession {
  email: string;
  cookie: string;
  csrfToken: string;
}

class MockAssetProber implements AssetVerificationProberPort {
  dnsResult: AssetProbeResult = { verified: true, detail: 'Mock DNS TXT matched.' };
  httpResult: AssetProbeResult = { verified: true, detail: 'Mock HTTP file matched.' };

  async checkDnsTxt(): Promise<AssetProbeResult> {
    return this.dnsResult;
  }

  async checkHttpFile(): Promise<AssetProbeResult> {
    return this.httpResult;
  }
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

describe('Day 5: Program Drafts, Assets & Verification (unverified asset cannot be published)', () => {
  let app: INestApplication;
  let mailer: InMemoryOutboxAuthMailer;
  let identityRepo: InMemoryIdentityRepository;
  let totpService: TotpService;
  let rateLimiter: AuthRateLimiterService;
  let prober: MockAssetProber;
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
    process.env.MFA_ENCRYPTION_KEY = 'day5-test-mfa-encryption-key-with-32-plus-chars!';
    prober = new MockAssetProber();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ASSET_VERIFICATION_PROBER_PORT)
      .useValue(prober)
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

  it('blocks unverified assets from publishing across DNS TXT, HTTP file, and manual review workflows', async () => {
    const owner = await registerAndLogin('d5-owner@example.com');
    const pm = await registerAndLogin('d5-pm@example.com');
    const analyst = await registerAndLogin('d5-analyst@example.com');
    const outsider = await registerAndLogin('d5-outsider@example.com');
    const ops = await registerAndLogin('d5-ops@example.com');
    identityRepo.setPlatformOperationsForTest(ops.email, true);

    await enrollAndConfirmMfa(owner);
    await enrollAndConfirmMfa(ops);

    const orgResp = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Acme Day 5', slug: 'acme-day5', domain: 'acme-d5.example.com' })
      .expect(201);
    const orgId = orgResp.body.id as string;

    await request(app.getHttpServer())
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

    // Wrong role (triage_analyst) and outsider cannot create program drafts
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs`)
      .set('Cookie', analyst.cookie)
      .set(CSRF_HEADER_NAME, analyst.csrfToken)
      .send({ name: 'Analyst Nope', slug: 'analyst-nope' })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs`)
      .set('Cookie', outsider.cookie)
      .set(CSRF_HEADER_NAME, outsider.csrfToken)
      .send({ name: 'Outsider Nope', slug: 'outsider-nope' })
      .expect(403);

    // Program manager creates draft program & updates summary
    const programResp = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ name: 'Core VDP', slug: 'core-vdp', visibility: 'PRIVATE' })
      .expect(201);
    const programId = programResp.body.id as string;

    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}/programs/${programId}`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ summary: 'Authorized research scope for Core VDP.' })
      .expect(200);

    // Publish preflight blocked when org is unverified and no in-scope assets exist
    const blockedEmpty = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/programs/${programId}/publish-readiness`)
      .set('Cookie', pm.cookie)
      .expect(200);
    expect(blockedEmpty.body.publishable).toBe(false);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/publish-preflight`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .expect(400);

    // Verify organization via Platform Operations
    await request(app.getHttpServer())
      .post(`/api/v1/admin/organizations/${orgId}/verification`)
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Verified org domain for Day 5 test')
      .send({ decision: 'VERIFIED' })
      .expect(200);

    // Add DOMAIN, WEB_APP, and MOBILE_APP assets
    const domainAsset = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ assetType: 'DOMAIN', identifier: 'app.acme-d5.example.com', inScope: true })
      .expect(201);
    const webAsset = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ assetType: 'WEB_APP', identifier: 'portal.acme-d5.example.com', inScope: true })
      .expect(201);
    const mobileAsset = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ assetType: 'MOBILE_APP', identifier: 'com.acme.d5.mobile', inScope: true })
      .expect(201);

    // MOBILE_APP cannot use DNS_TXT or HTTP_FILE
    await request(app.getHttpServer())
      .post(
        `/api/v1/organizations/${orgId}/programs/${programId}/assets/${mobileAsset.body.id}/verify`,
      )
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ method: 'DNS_TXT' })
      .expect(400);
    await request(app.getHttpServer())
      .post(
        `/api/v1/organizations/${orgId}/programs/${programId}/assets/${mobileAsset.body.id}/verify`,
      )
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ method: 'HTTP_FILE' })
      .expect(400);

    // DNS_TXT failure leaves asset FAILED and publish blocked
    prober.dnsResult = { verified: false, detail: 'TXT missing.' };
    const dnsFail = await request(app.getHttpServer())
      .post(
        `/api/v1/organizations/${orgId}/programs/${programId}/assets/${domainAsset.body.id}/verify`,
      )
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ method: 'DNS_TXT' })
      .expect(200);
    expect(dnsFail.body.asset.verificationStatus).toBe('FAILED');

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/publish-preflight`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .expect(400);

    // DNS_TXT success verifies DOMAIN
    prober.dnsResult = { verified: true, detail: 'TXT matched.' };
    const dnsPass = await request(app.getHttpServer())
      .post(
        `/api/v1/organizations/${orgId}/programs/${programId}/assets/${domainAsset.body.id}/verify`,
      )
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ method: 'DNS_TXT' })
      .expect(200);
    expect(dnsPass.body.asset.verificationStatus).toBe('VERIFIED');

    // HTTP_FILE success verifies WEB_APP
    prober.httpResult = { verified: true, detail: 'HTTP file matched.' };
    const httpPass = await request(app.getHttpServer())
      .post(
        `/api/v1/organizations/${orgId}/programs/${programId}/assets/${webAsset.body.id}/verify`,
      )
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({ method: 'HTTP_FILE' })
      .expect(200);
    expect(httpPass.body.asset.verificationStatus).toBe('VERIFIED');

    // MOBILE_APP manual review submission leaves it PENDING_MANUAL_REVIEW (still unpublishable!)
    const manualReq = await request(app.getHttpServer())
      .post(
        `/api/v1/organizations/${orgId}/programs/${programId}/assets/${mobileAsset.body.id}/verify`,
      )
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .send({
        method: 'MANUAL_REVIEW',
        proofNote: 'Verified Play Store developer listing ownership proof.',
      })
      .expect(200);
    expect(manualReq.body.asset.verificationStatus).toBe('PENDING_MANUAL_REVIEW');

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/publish-preflight`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .expect(400);

    // Owner cannot self-approve manual asset review
    await request(app.getHttpServer())
      .post(`/api/v1/admin/assets/${mobileAsset.body.id}/verification`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Trying to self approve mobile asset')
      .send({ decision: 'VERIFIED' })
      .expect(403);

    // Platform Ops approves mobile asset -> now publish preflight succeeds!
    const adminQueue = await request(app.getHttpServer())
      .get('/api/v1/admin/assets?status=PENDING_MANUAL_REVIEW')
      .set('Cookie', ops.cookie)
      .set(ADMIN_REASON_HEADER_NAME, 'Reviewing pending manual assets')
      .expect(200);
    expect(adminQueue.body.items).toHaveLength(1);
    expect(adminQueue.body.items[0].id).toBe(mobileAsset.body.id);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/assets/${mobileAsset.body.id}/verification`)
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Play Store listing ownership confirmed')
      .send({ decision: 'VERIFIED' })
      .expect(200);

    const ready = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/publish-preflight`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .expect(200);
    expect(ready.body.publishable).toBe(true);

    // Revoking any in-scope asset blocks publishing again
    await request(app.getHttpServer())
      .post(`/api/v1/admin/assets/${mobileAsset.body.id}/verification`)
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Revoking ownership pending recheck')
      .send({ decision: 'REVOKED' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/publish-preflight`)
      .set('Cookie', pm.cookie)
      .set(CSRF_HEADER_NAME, pm.csrfToken)
      .expect(400);
  });

  it('enforces cross-tenant isolation on programs and assets', async () => {
    const ownerA = await registerAndLogin('d5-iso-a@example.com');
    const ownerB = await registerAndLogin('d5-iso-b@example.com');
    await enrollAndConfirmMfa(ownerA);
    await enrollAndConfirmMfa(ownerB);

    const orgA = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', ownerA.cookie)
      .set(CSRF_HEADER_NAME, ownerA.csrfToken)
      .send({ name: 'Iso Org A', slug: 'iso-org-a-d5', domain: 'iso-a.example.com' })
      .expect(201);
    const orgB = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', ownerB.cookie)
      .set(CSRF_HEADER_NAME, ownerB.csrfToken)
      .send({ name: 'Iso Org B', slug: 'iso-org-b-d5', domain: 'iso-b.example.com' })
      .expect(201);

    const progB = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgB.body.id}/programs`)
      .set('Cookie', ownerB.cookie)
      .set(CSRF_HEADER_NAME, ownerB.csrfToken)
      .send({ name: 'Org B Secret', slug: 'org-b-secret-d5' })
      .expect(201);

    // Owner A blocked from Org B programs
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgB.body.id}/programs/${progB.body.id}`)
      .set('Cookie', ownerA.cookie)
      .expect(403);

    // Cross-tenant IDOR: passing Org B programId under Org A route fails (404)
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgA.body.id}/programs/${progB.body.id}`)
      .set('Cookie', ownerA.cookie)
      .expect(404);
  });

  it('rejects malformed UUIDs with 400 and blocks manual review downgrade of already-verified assets', async () => {
    const owner = await registerAndLogin('d5-hard-owner@example.com');
    const ops = await registerAndLogin('d5-hard-ops@example.com');
    identityRepo.setPlatformOperationsForTest(ops.email, true);
    await enrollAndConfirmMfa(owner);
    await enrollAndConfirmMfa(ops);

    const orgResp = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Hardening D5', slug: 'hardening-d5', domain: 'hard-d5.example.com' })
      .expect(201);
    const orgId = orgResp.body.id as string;

    // Malformed programId & admin assetId must return 400 (never 500)
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/programs/not-a-uuid`)
      .set('Cookie', owner.cookie)
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/v1/admin/assets/not-a-uuid/verification')
      .set('Cookie', ops.cookie)
      .set(CSRF_HEADER_NAME, ops.csrfToken)
      .set(ADMIN_REASON_HEADER_NAME, 'Testing malformed asset UUID')
      .send({ decision: 'VERIFIED' })
      .expect(400);

    const progResp = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ name: 'Hardening Prog', slug: 'hardening-prog-d5' })
      .expect(201);
    const programId = progResp.body.id as string;

    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/programs/${programId}/assets/not-a-uuid/verify`)
      .set('Cookie', owner.cookie)
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets/not-a-uuid/verify`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ method: 'DNS_TXT' })
      .expect(400);

    const domainAsset = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets`)
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ assetType: 'DOMAIN', identifier: 'hard-d5.example.com', inScope: true })
      .expect(201);

    // Verify via DNS TXT -> VERIFIED
    prober.dnsResult = { verified: true, detail: 'Matched.' };
    await request(app.getHttpServer())
      .post(
        `/api/v1/organizations/${orgId}/programs/${programId}/assets/${domainAsset.body.id}/verify`,
      )
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({ method: 'DNS_TXT' })
      .expect(200);

    // Requesting MANUAL_REVIEW on an already-VERIFIED asset must be rejected (400)
    await request(app.getHttpServer())
      .post(
        `/api/v1/organizations/${orgId}/programs/${programId}/assets/${domainAsset.body.id}/verify`,
      )
      .set('Cookie', owner.cookie)
      .set(CSRF_HEADER_NAME, owner.csrfToken)
      .send({
        method: 'MANUAL_REVIEW',
        proofNote: 'Attempting to downgrade an already verified domain.',
      })
      .expect(400);
  });
});
