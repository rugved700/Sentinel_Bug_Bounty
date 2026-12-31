import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CSRF_HEADER_NAME, SESSION_COOKIE_NAME } from '@sentinel/contracts';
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

describe('Day 3 live Neon PostgreSQL integration (MFA, Orgs, Append-Only Audit)', () => {
  jest.setTimeout(90_000);

  let app: INestApplication | undefined;
  let prisma: PrismaService | undefined;
  let mailer: InMemoryOutboxAuthMailer | undefined;
  let totpService: TotpService | undefined;
  let rateLimiter: AuthRateLimiterService | undefined;
  let neonActive = false;
  let ownerEmail = '';
  let outsiderEmail = '';
  let orgSlug = '';

  beforeAll(async () => {
    const origDriver = process.env.IDENTITY_REPO_DRIVER;
    delete process.env.IDENTITY_REPO_DRIVER;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const dbUrl = process.env.DATABASE_URL ?? '';
    neonActive = dbUrl.includes('neon.tech') || process.env.RUN_PG_TESTS === 'true';

    if (!neonActive) {
      await moduleRef.close();
      if (origDriver !== undefined) {
        process.env.IDENTITY_REPO_DRIVER = origDriver;
      }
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
    ownerEmail = `day3-owner-${suffix}@sentinel.invalid`;
    outsiderEmail = `day3-outsider-${suffix}@sentinel.invalid`;
    orgSlug = `day3-neon-${suffix}`;
  });

  afterAll(async () => {
    if (prisma) {
      if (orgSlug) {
        await prisma.organization.deleteMany({ where: { slug: orgSlug } });
      }
      const emails = [ownerEmail, outsiderEmail].filter(Boolean);
      if (emails.length > 0) {
        await prisma.user.deleteMany({ where: { email: { in: emails } } });
      }
    }
    rateLimiter?.reset();
    if (app) {
      await app.close();
    }
  });

  it('encrypts TOTP secret, enforces cross-tenant RBAC, and blocks UPDATE/DELETE on audit_events via DB trigger', async () => {
    if (!neonActive || !app || !prisma || !mailer || !totpService) {
      return;
    }

    const password = 'NeonDay3Password!2026';

    // Register & verify owner + outsider
    for (const email of [ownerEmail, outsiderEmail]) {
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

    const ownerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: ownerEmail, password })
      .expect(200);
    const ownerCookie = extractSessionCookie(ownerLogin.headers['set-cookie']);
    const ownerCsrf = ownerLogin.body.csrfToken as string;

    const outsiderLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: outsiderEmail, password })
      .expect(200);
    const outsiderCookie = extractSessionCookie(outsiderLogin.headers['set-cookie']);

    // Enroll + confirm MFA
    const enroll = await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/enroll')
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .expect(200);
    const secretBase32 = enroll.body.secretBase32 as string;
    const code = totpService.generateTotpCode(secretBase32);

    await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/confirm')
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ code })
      .expect(200);

    // Verify stored secret in Neon is encrypted (never plaintext Base32)
    const ownerRow = await prisma.user.findUnique({ where: { email: ownerEmail } });
    expect(ownerRow?.mfaSecretEncrypted).toBeTruthy();
    expect(ownerRow!.mfaSecretEncrypted!.startsWith('v1$')).toBe(true);
    expect(ownerRow!.mfaSecretEncrypted).not.toContain(secretBase32);

    // Create organization
    const orgResp = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ name: 'Neon Day 3 Org', slug: orgSlug, domain: 'neon-day3.example.com' })
      .expect(201);
    const orgId = orgResp.body.id as string;

    // Malformed UUID must return 400 cleanly (never 500 from Postgres invalid uuid syntax)
    await request(app.getHttpServer())
      .get('/api/v1/organizations/not-a-valid-uuid')
      .set('Cookie', ownerCookie)
      .expect(400);

    // Cross-tenant outsider blocked
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', outsiderCookie)
      .expect(403);

    // Sole owner_admin cannot be silently demoted via POST /members upsert on live Postgres
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members`)
      .set('Cookie', ownerCookie)
      .set(CSRF_HEADER_NAME, ownerCsrf)
      .send({ email: ownerEmail, role: 'triage_analyst' })
      .expect(400);

    // Fetch org audit event written in Neon
    const auditResp = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/audit`)
      .set('Cookie', ownerCookie)
      .expect(200);
    const auditEventId = auditResp.body.items[0].id as string;
    expect(auditEventId).toBeTruthy();

    // Verify PostgreSQL trigger blocks both UPDATE and DELETE on audit_events
    await expect(
      prisma.$executeRawUnsafe(
        `UPDATE "audit_events" SET "action" = 'tampered' WHERE "id" = '${auditEventId}'::uuid`,
      ),
    ).rejects.toThrow(/append-only/i);

    await expect(
      prisma.$executeRawUnsafe(`DELETE FROM "audit_events" WHERE "id" = '${auditEventId}'::uuid`),
    ).rejects.toThrow(/append-only/i);
  });
});
