import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CSRF_HEADER_NAME, SESSION_COOKIE_NAME } from '@sentinel/contracts';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { configureApp } from '../../app.setup';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { AuthCryptoService } from './crypto/auth-crypto.service';
import { AuthRateLimiterService } from './guards/auth-rate-limit.guard';
import { AUTH_MAILER_PORT, InMemoryOutboxAuthMailer } from './ports/auth-mailer.port';

function getSetCookies(header: string | string[] | undefined): string[] {
  if (!header) {
    return [];
  }
  return Array.isArray(header) ? header : [header];
}

function extractCookieValue(setCookies: string[], name: string): string | null {
  for (const cookie of setCookies) {
    const firstPart = cookie.split(';')[0] ?? '';
    const eqIdx = firstPart.indexOf('=');
    if (eqIdx > 0 && firstPart.slice(0, eqIdx).trim() === name) {
      return decodeURIComponent(firstPart.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

describe('Identity & Access live Neon PostgreSQL integration', () => {
  jest.setTimeout(30_000);

  let app: INestApplication | undefined;
  let prisma: PrismaService | undefined;
  let mailer: InMemoryOutboxAuthMailer | undefined;
  let cryptoService: AuthCryptoService | undefined;
  let rateLimiter: AuthRateLimiterService | undefined;
  let testEmail = '';
  let neonActive = false;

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
    cryptoService = moduleRef.get(AuthCryptoService);
    rateLimiter = moduleRef.get(AuthRateLimiterService);
    testEmail = `day2-neon-${randomUUID()}@sentinel.invalid`;
  });

  afterAll(async () => {
    if (prisma && testEmail) {
      await prisma.user.deleteMany({ where: { email: testEmail } });
    }
    rateLimiter?.reset();
    if (app) {
      await app.close();
    }
  });

  it('persists hashed tokens, verifies email, manages sessions, and revokes on password reset in Neon', async () => {
    if (!neonActive || !app || !prisma || !mailer || !cryptoService) {
      return;
    }

    const oldPassword = 'NeonInitialPassword!2026';
    const newPassword = 'NeonRotatedPassword!2027';

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: testEmail, password: oldPassword })
      .expect(202);

    const verifyMsg = mailer.getDispatchedMessages().find((m) => m.kind === 'EMAIL_VERIFICATION');
    expect(verifyMsg).toBeDefined();

    // Confirm raw token is NOT stored in Neon; only SHA-256 hash is stored
    const storedVerifyToken = await prisma.authActionToken.findUnique({
      where: { tokenHash: cryptoService.sha256Hex(verifyMsg!.token) },
    });
    expect(storedVerifyToken).not.toBeNull();
    expect(storedVerifyToken!.tokenHash).not.toBe(verifyMsg!.token);

    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyMsg!.token })
      .expect(200);

    const loginResp = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: testEmail, password: oldPassword })
      .expect(200);
    const firstSessionToken = extractCookieValue(
      getSetCookies(loginResp.headers['set-cookie']),
      SESSION_COOKIE_NAME,
    )!;
    const firstCookie = `${SESSION_COOKIE_NAME}=${firstSessionToken}`;

    const meResp = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', firstCookie)
      .expect(200);
    expect(meResp.body.user.email).toBe(testEmail);

    await request(app.getHttpServer())
      .post('/api/v1/auth/password/forgot')
      .send({ email: testEmail })
      .expect(200);
    const resetMsg = mailer.getDispatchedMessages().find((m) => m.kind === 'PASSWORD_RESET');
    expect(resetMsg).toBeDefined();

    await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({ token: resetMsg!.token, newPassword })
      .expect(200);

    // Verify revokedAt is set in Neon for the prior session
    const revokedSession = await prisma.userSession.findUnique({
      where: { tokenHash: cryptoService.sha256Hex(firstSessionToken) },
    });
    expect(revokedSession).not.toBeNull();
    expect(revokedSession!.revokedAt).not.toBeNull();

    // Sign in with new password and log out with CSRF
    const secondLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: testEmail, password: newPassword })
      .expect(200);
    const secondSessionToken = extractCookieValue(
      getSetCookies(secondLogin.headers['set-cookie']),
      SESSION_COOKIE_NAME,
    )!;
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${secondSessionToken}`)
      .set(CSRF_HEADER_NAME, secondLogin.body.csrfToken)
      .expect(200);
  });
});
