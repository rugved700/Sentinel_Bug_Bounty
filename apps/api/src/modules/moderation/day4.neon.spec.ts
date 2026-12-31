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

describe('Day 4 live Neon PostgreSQL integration (Profiles & Admin Org Verification)', () => {
  jest.setTimeout(60_000);

  let app: INestApplication | undefined;
  let prisma: PrismaService | undefined;
  let mailer: InMemoryOutboxAuthMailer | undefined;
  let totpService: TotpService | undefined;
  let rateLimiter: AuthRateLimiterService | undefined;
  let neonActive = false;
  let ownerEmail = '';
  let opsEmail = '';
  let orgSlug = '';
  let handle = '';

  beforeAll(async () => {
    delete process.env.IDENTITY_REPO_DRIVER;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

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
    ownerEmail = `day4-owner-${suffix}@sentinel.invalid`;
    opsEmail = `day4-ops-${suffix}@sentinel.invalid`;
    orgSlug = `day4-neon-${suffix}`;
    handle = `day4_${suffix}`;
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

  it('persists separated researcher profile and completes admin organization verification on Neon', async () => {
    if (!neonActive || !app || !prisma || !mailer || !totpService) {
      return;
    }

    const password = 'NeonDay4Password!2026';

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

    // Grant platform_operations to ops test account directly in DB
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

    // Researcher profile upsert & public/private separation
    await request(app.getHttpServer())
      .put('/api/v1/researchers/me/profile')
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({
        handle,
        displayName: 'Day 4 Neon Researcher',
        bio: 'Synthetic Neon test profile',
        websiteUrl: 'https://neon-demo.example.com',
        isPublic: true,
        legalName: 'Private Neon Name',
        countryCode: 'US',
        payoutContactEmail: 'private-neon@example.com',
      })
      .expect(200);

    const publicProfile = await request(app.getHttpServer())
      .get(`/api/v1/researchers/public/${handle}`)
      .expect(200);
    expect(publicProfile.body.handle).toBe(handle);
    expect(publicProfile.body.legalName).toBeUndefined();
    expect(publicProfile.body.payoutContactEmail).toBeUndefined();

    // Enroll MFA for both users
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

    // Create org, submit proof, verify via admin endpoint
    const createdOrg = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ name: 'Neon Day 4 Org', slug: orgSlug, domain: 'neon-day4.example.com' })
      .expect(201);
    const orgId = createdOrg.body.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/verification-request`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({
        verificationContactEmail: 'security@neon-day4.example.com',
        verificationProofNote: 'Domain proof prepared for live Neon verification test.',
      })
      .expect(200);

    const verifiedOrg = await request(app.getHttpServer())
      .post(`/api/v1/admin/organizations/${orgId}/verification`)
      .set('Cookie', opsCookie)
      .set(CSRF_HEADER_NAME, opsCsrf)
      .set(ADMIN_REASON_HEADER_NAME, 'Neon Day 4 integration verification')
      .send({ decision: 'VERIFIED' })
      .expect(200);
    expect(verifiedOrg.body.verificationStatus).toBe('VERIFIED');
    expect(verifiedOrg.body.verifiedAt).toBeTruthy();
  });
});
