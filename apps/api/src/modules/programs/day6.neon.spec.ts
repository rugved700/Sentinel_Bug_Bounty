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

describe('Day 6 live Neon PostgreSQL integration (Immutable Versions & Lifecycle)', () => {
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
    checkDnsTxt: async () => ({ verified: true, detail: 'Live Neon DNS TXT ok.' }),
    checkHttpFile: async () => ({ verified: true, detail: 'Live Neon HTTP file ok.' }),
  };

  beforeAll(async () => {
    delete process.env.IDENTITY_REPO_DRIVER;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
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
    ownerEmail = `day6-owner-${suffix}@sentinel.invalid`;
    opsEmail = `day6-ops-${suffix}@sentinel.invalid`;
    orgSlug = `day6-org-${suffix}`;
    programSlug = `day6-prog-${suffix}`;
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
    if (app) await app.close();
  });

  it('enforces immutable program_versions via Neon DB trigger and completes public review lifecycle', async () => {
    if (!neonActive || !app || !prisma || !mailer || !totpService) {
      return;
    }

    const password = 'NeonDay6Password!2026';

    for (const email of [ownerEmail, opsEmail]) {
      await request(app.getHttpServer()).post('/api/v1/auth/register').send({ email, password }).expect(202);
      const msg = [...mailer.getDispatchedMessages()]
        .reverse()
        .find((m) => m.kind === 'EMAIL_VERIFICATION' && m.to === email);
      await request(app.getHttpServer()).post('/api/v1/auth/verify-email').send({ token: msg!.token }).expect(200);
    }

    await prisma.user.update({ where: { email: opsEmail }, data: { isPlatformOperations: true } });

    const ownerLogin = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: ownerEmail, password }).expect(200);
    const ownerCookie = extractSessionCookie(ownerLogin.headers['set-cookie']);
    const ownerCsrf = ownerLogin.body.csrfToken as string;

    const opsLogin = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: opsEmail, password }).expect(200);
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
      .send({ name: 'Neon Day 6 Org', slug: orgSlug, domain: 'neon-day6.example.com' })
      .expect(201);
    const orgId = orgResp.body.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/admin/organizations/${orgId}/verification`)
      .set('Cookie', opsCookie)
      .set(CSRF_HEADER_NAME, opsCsrf)
      .set(ADMIN_REASON_HEADER_NAME, 'Neon Day 6 org verification')
      .send({ decision: 'VERIFIED' })
      .expect(200);

    const progResp = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ name: 'Neon Day 6 Public', slug: programSlug, visibility: 'PUBLIC' })
      .expect(201);
    const programId = progResp.body.id as string;

    const asset = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ assetType: 'DOMAIN', identifier: 'neon-day6.example.com', inScope: true })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/assets/${asset.body.id}/verify`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ method: 'DNS_TXT' })
      .expect(200);

    const v1 = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/versions`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({
        scopeSummary: 'Neon immutable scope v1.',
        exclusions: 'No DoS or social engineering v1.',
        rules: 'Follow responsible disclosure v1.',
        safeHarborText: 'Authorized good faith testing v1.',
        rewardPolicy: 'VDP recognition only v1.',
      })
      .expect(201);

    // PostgreSQL trigger blocks direct UPDATE on program_versions
    await expect(
      prisma.$executeRawUnsafe(
        `UPDATE "program_versions" SET "rules" = 'tampered' WHERE "id" = '${v1.body.id}'::uuid`,
      ),
    ).rejects.toThrow(/immutable/i);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/versions`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({
        scopeSummary: 'Neon immutable scope v2.',
        exclusions: 'No DoS or social engineering v2.',
        rules: 'Follow responsible disclosure v2.',
        safeHarborText: 'Authorized good faith testing v2.',
        rewardPolicy: 'Bounty tracking enabled v2.',
      })
      .expect(201);

    const v1Check = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/programs/${programId}/versions/1`)
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(v1Check.body.rules).toBe('Follow responsible disclosure v1.');

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/submit-review`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .expect(200);

    const approved = await request(app.getHttpServer())
      .post(`/api/v1/admin/programs/${programId}/review`)
      .set('Cookie', opsCookie)
      .set(CSRF_HEADER_NAME, opsCsrf)
      .set(ADMIN_REASON_HEADER_NAME, 'Approved live Neon public program')
      .send({ decision: 'APPROVE_PUBLISH' })
      .expect(200);
    expect(approved.body.status).toBe('PUBLISHED');

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/pause`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .expect(200);

    const closed = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/programs/${programId}/close`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .expect(200);
    expect(closed.body.status).toBe('CLOSED');
  });
});
