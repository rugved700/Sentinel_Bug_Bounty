import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  ADMIN_REASON_HEADER_NAME,
  CSRF_HEADER_NAME,
  SESSION_COOKIE_NAME,
} from '@sentinel/contracts';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { configureApp } from '../../app.setup';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { TotpService } from '../identity-access/crypto/totp.service';
import { AuthRateLimiterService } from '../identity-access/guards/auth-rate-limit.guard';
import { AUTH_MAILER_PORT, InMemoryOutboxAuthMailer } from '../identity-access/ports/auth-mailer.port';
import {
  ASSET_VERIFICATION_PROBER_PORT,
  AssetVerificationProberPort,
} from './ports/asset-verification-prober.port';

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

describe('Day 5 live Neon PostgreSQL integration (Programs, Assets & Verification)', () => {
  jest.setTimeout(120_000);

  let app: INestApplication | undefined;
  let prisma: PrismaService | undefined;
  let mailer: InMemoryOutboxAuthMailer | undefined;
  let totpService: TotpService | undefined;
  let rateLimiter: AuthRateLimiterService | undefined;
  let neonActive = false;
  let ownerEmail = '';
  let opsEmail = '';
  let orgSlug = '';
  let programSlug = '';

  const mockProber: AssetVerificationProberPort = {
    async checkDnsTxt() {
      return { verified: true, detail: 'Live Neon test DNS TXT matched.' };
    },
    async checkHttpFile() {
      return { verified: true, detail: 'Live Neon test HTTP file matched.' };
    },
  };

  beforeAll(async () => {
    delete process.env.IDENTITY_REPO_DRIVER;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ASSET_VERIFICATION_PROBER_PORT)
      .useValue(mockProber)
      .compile();

    const dbUrl = process.env.DATABASE_URL ?? '';
    neonActive = dbUrl.includes('neon.tech') || process.env.RUN_PG_TESTS === 'true';
    if (!neonActive) {
      await moduleRef.close();
      return;
    }

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = moduleRef.get(PrismaService);
    mailer = moduleRef.get<InMemoryOutboxAuthMailer>(AUTH_MAILER_PORT);
    totpService = moduleRef.get(TotpService);
    rateLimiter = moduleRef.get(AuthRateLimiterService);

    const suffix = randomUUID().slice(0, 8);
    ownerEmail = `day5-owner-${suffix}@sentinel.invalid`;
    opsEmail = `day5-ops-${suffix}@sentinel.invalid`;
    orgSlug = `day5-org-${suffix}`;
    programSlug = `day5-prog-${suffix}`;
  });

  afterAll(async () => {
    if (prisma) {
      if (orgSlug) {
        await prisma.organization.deleteMany({ where: { slug: orgSlug } });
      }
      const emails = [ownerEmail, opsEmail].filter(Boolean);
      if (emails.length > 0) {
        await prisma.user.deleteMany({ where: { email: { in: emails } } });
      }
    }
    rateLimiter?.reset();
    if (app) {
      await app.close();
    }
  });

  it('persists program draft, assets, verification attempts, and blocks publishing until all in-scope assets verify', async () => {
    if (!neonActive || !app || !prisma || !mailer || !totpService) {
      return;
    }

    const password = 'NeonDay5Password!2026';

    for (const email of [ownerEmail, opsEmail]) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password })
        .expect(202);
      const msg = [...mailer.getDispatchedMessages()]
        .reverse()
        .find((m) => m.kind === 'EMAIL_VERIFICATION' && m.to === email);
      await request(app.getHttpServer())
        .post('/api/v1/auth/verify-email')
        .send({ token: msg!.token })
        .expect(200);
    }

    await prisma.user.update({
      where: { email: opsEmail },
      data: { isPlatformOperations: true },
    });

    const ownerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: ownerEmail, password })
      .expect(200);
    const ownerCookie = extractSessionCookie(ownerLogin.headers['set-cookie']);
    const ownerCsrf = ownerLogin.body.csrfToken as string;

    const opsLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: opsEmail, password })
      .expect(200);
    const opsCookie = extractSessionCookie(opsLogin.headers['set-cookie']);
    const opsCsrf = opsLogin.body.csrfToken as string;

    for (const session of [
      { cookie: ownerCookie, csrf: ownerCsrf },
      { cookie: opsCookie, csrf: opsCsrf },
    ]) {
      const enroll = await request(app.getHttpServer())
        .post('/api/v1/auth/mfa/enroll')
        .set('Cookie', session.cookie)
        .set(CSRF_HEADER_NAME, session.csrf)
        .expect(200);
      const code = totpService.generateTotpCode(enroll.body.secretBase32 as string);
      await request(app.getHttpServer())
        .post('/api/v1/auth/mfa/confirm')
        .set('Cookie', session.cookie)
        .set(CSRF_HEADER_NAME, session.csrf)
        .send({ code })
        .expect(200);
    }

    const orgResp = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ name: 'Neon Day 5 Org', slug: orgSlug, domain: 'neon-day5.example.com' })
      .expect(201);
    const orgId = orgResp.body.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/admin/organizations/${orgId}/verification`)
      .set('Cookie', opsCookie)
      .set(CSRF_HEADER_NAME, opsCsrf)
      .set(ADMIN_REASON_HEADER_NAME, 'Neon Day 5 org verification')
      .send({ decision: 'VERIFIED' })
      .expect(200);

    const progResp = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ name: 'Neon Day 5 Program', slug: programSlug, visibility: 'PRIVATE' })
      .expect(201);
    const programId = progResp.body.id as string;

    const domainAsset = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ assetType: 'DOMAIN', identifier: 'neon-day5.example.com', inScope: true })
      .expect(201);
    const mobileAsset = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ assetType: 'MOBILE_APP', identifier: 'com.neon.day5.app', inScope: true })
      .expect(201);

    // Unverified -> publish preflight blocked (400)
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/publish-preflight`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .expect(400);

    // Verify domain via DNS TXT
    await request(app.getHttpServer())
      .post(
        `/api/v1/organizations/${orgId}/programs/${programId}/assets/${domainAsset.body.id}/verify`,
      )
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ method: 'DNS_TXT' })
      .expect(200);

    // Request manual review for mobile asset & approve via admin
    await request(app.getHttpServer())
      .post(
        `/api/v1/organizations/${orgId}/programs/${programId}/assets/${mobileAsset.body.id}/verify`,
      )
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({
        method: 'MANUAL_REVIEW',
        proofNote: 'Live Neon test ownership proof for mobile app.',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/assets/${mobileAsset.body.id}/verification`)
      .set('Cookie', opsCookie)
      .set(CSRF_HEADER_NAME, opsCsrf)
      .set(ADMIN_REASON_HEADER_NAME, 'Live Neon manual asset approval')
      .send({ decision: 'VERIFIED' })
      .expect(200);

    // All verified -> publish preflight passes (200)
    const ready = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/publish-preflight`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .expect(200);
    expect(ready.body.publishable).toBe(true);

    // Confirm asset_verifications history persisted in Neon
    const attempts = await prisma.assetVerification.findMany({
      where: { organizationId: orgId },
    });
    expect(attempts.length).toBeGreaterThanOrEqual(3);
  });
});
