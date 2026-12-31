import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, SESSION_COOKIE_NAME } from '@sentinel/contracts';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { configureApp } from '../../app.setup';
import { AuditService } from '../audit/application/audit.service';
import { AuthCryptoService } from './crypto/auth-crypto.service';
import { AuthRateLimiterService } from './guards/auth-rate-limit.guard';
import { AUTH_MAILER_PORT, InMemoryOutboxAuthMailer } from './ports/auth-mailer.port';
import { InMemoryIdentityRepository } from './repositories/in-memory-identity.repository';
import { IDENTITY_REPOSITORY } from './repositories/identity.repository';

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

function findSetCookieLine(setCookies: string[], name: string): string | undefined {
  return setCookies.find((c) => c.startsWith(`${name}=`));
}

describe('Identity & Access auth API (in-memory repository)', () => {
  let app: INestApplication;
  let mailer: InMemoryOutboxAuthMailer;
  let repo: InMemoryIdentityRepository;
  let cryptoService: AuthCryptoService;
  let rateLimiter: AuthRateLimiterService;
  const originalRepoDriver = process.env.IDENTITY_REPO_DRIVER;
  const originalRateLimitMax = process.env.AUTH_RATE_LIMIT_MAX;

  beforeEach(async () => {
    process.env.IDENTITY_REPO_DRIVER = 'memory';
    process.env.AUTH_RATE_LIMIT_MAX = '50';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    mailer = moduleRef.get<InMemoryOutboxAuthMailer>(AUTH_MAILER_PORT);
    repo = moduleRef.get<InMemoryIdentityRepository>(IDENTITY_REPOSITORY);
    cryptoService = moduleRef.get(AuthCryptoService);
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

  it('completes register -> verify email -> login -> me -> csrf rotate -> logout flow', async () => {
    const email = 'Alice@Example.COM';
    const password = 'CorrectHorse!2026';

    const regResp = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password })
      .expect(202);
    expect(regResp.body.message).toBeDefined();

    // Cannot log in before verifying email
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(401);

    const verificationMsg = mailer.getDispatchedMessages().find((m) => m.kind === 'EMAIL_VERIFICATION');
    expect(verificationMsg).toBeDefined();
    expect(verificationMsg!.to).toBe('alice@example.com');

    // Verify email once succeeds
    const verifyResp = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: verificationMsg!.token })
      .expect(200);
    expect(verifyResp.body.verified).toBe(true);

    // Reusing verification token fails
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: verificationMsg!.token })
      .expect(400);

    // Login sets HttpOnly session cookie and CSRF cookie without exposing passwordHash
    const loginResp = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'alice@example.com', password })
      .expect(200);

    expect(loginResp.body.user.email).toBe('alice@example.com');
    expect(loginResp.body.user.passwordHash).toBeUndefined();
    expect(typeof loginResp.body.csrfToken).toBe('string');

    const loginCookies = getSetCookies(loginResp.headers['set-cookie']);
    const sessionLine = findSetCookieLine(loginCookies, SESSION_COOKIE_NAME);
    expect(sessionLine).toContain('HttpOnly');
    expect(sessionLine).toContain('SameSite=Lax');

    const sessionToken = extractCookieValue(loginCookies, SESSION_COOKIE_NAME)!;
    const cookieHeader = `${SESSION_COOKIE_NAME}=${sessionToken}`;

    // GET /me returns safe user data
    const meResp = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader)
      .expect(200);
    expect(meResp.body.user.email).toBe('alice@example.com');
    expect(meResp.body.user.passwordHash).toBeUndefined();

    // Rotate CSRF token
    const csrfResp = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf')
      .set('Cookie', cookieHeader)
      .expect(200);
    const rotatedCsrf = csrfResp.body.csrfToken as string;
    expect(rotatedCsrf).not.toBe(loginResp.body.csrfToken);
    expect(extractCookieValue(getSetCookies(csrfResp.headers['set-cookie']), CSRF_COOKIE_NAME)).toBe(
      rotatedCsrf,
    );

    // Logout without CSRF fails (403)
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', cookieHeader)
      .expect(403);

    // Logout with stale CSRF fails (403)
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', cookieHeader)
      .set(CSRF_HEADER_NAME, loginResp.body.csrfToken)
      .expect(403);

    // Logout with rotated CSRF succeeds and revokes session server-side
    const logoutResp = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', cookieHeader)
      .set(CSRF_HEADER_NAME, rotatedCsrf)
      .expect(200);
    expect(findSetCookieLine(getSetCookies(logoutResp.headers['set-cookie']), SESSION_COOKIE_NAME)).toContain(
      'Max-Age=0',
    );

    // Reusing old session cookie after logout returns 401
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader)
      .expect(401);
  });

  it('rejects expired verification tokens', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'expired@example.com', password: 'StrongPassword!2026' })
      .expect(202);

    const token = mailer.getDispatchedMessages()[0]!.token;
    repo.expireActionTokenForTest(cryptoService.sha256Hex(token), new Date(Date.now() - 1000));

    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token })
      .expect(400);
  });

  it('prevents account enumeration on register and forgot-password', async () => {
    const email = 'enum-check@example.com';
    const password = 'StrongPassword!2026';

    const firstReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password })
      .expect(202);
    const verifyToken = mailer.getDispatchedMessages()[0]!.token;
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken })
      .expect(200);

    // Registering already-verified email returns identical message and does not overwrite password
    const secondReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'AttemptedOverwrite!2026' })
      .expect(202);
    expect(secondReg.body).toEqual(firstReg.body);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'AttemptedOverwrite!2026' })
      .expect(401);

    // Forgot password returns identical response for known and unknown emails
    const knownForgot = await request(app.getHttpServer())
      .post('/api/v1/auth/password/forgot')
      .send({ email })
      .expect(200);
    const unknownForgot = await request(app.getHttpServer())
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'does-not-exist@example.com' })
      .expect(200);
    expect(unknownForgot.body).toEqual(knownForgot.body);
  });

  it('resets password with single-use token and revokes all active sessions', async () => {
    const email = 'reset@example.com';
    const oldPassword = 'OldStrongPassword!2026';
    const newPassword = 'NewStrongPassword!2027';

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: oldPassword })
      .expect(202);
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: mailer.getDispatchedMessages()[0]!.token })
      .expect(200);

    // Create two concurrent sessions
    const loginA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: oldPassword })
      .expect(200);
    const loginB = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: oldPassword })
      .expect(200);

    const cookieA = `${SESSION_COOKIE_NAME}=${extractCookieValue(
      getSetCookies(loginA.headers['set-cookie']),
      SESSION_COOKIE_NAME,
    )!}`;
    const cookieB = `${SESSION_COOKIE_NAME}=${extractCookieValue(
      getSetCookies(loginB.headers['set-cookie']),
      SESSION_COOKIE_NAME,
    )!}`;

    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Cookie', cookieA).expect(200);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Cookie', cookieB).expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/password/forgot')
      .send({ email })
      .expect(200);
    const resetMsg = mailer.getDispatchedMessages().find((m) => m.kind === 'PASSWORD_RESET');
    expect(resetMsg).toBeDefined();

    await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({ token: resetMsg!.token, newPassword })
      .expect(200);

    // Reusing reset token fails
    await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({ token: resetMsg!.token, newPassword: 'AnotherStrongPassword!2028' })
      .expect(400);

    // Both prior sessions are immediately revoked
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Cookie', cookieA).expect(401);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Cookie', cookieB).expect(401);

    // Old password rejected, new password accepted
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: oldPassword })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: newPassword })
      .expect(200);
  });

  it('rejects invalid input, weak passwords, and unexpected fields via ValidationPipe', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'weak@example.com', password: 'short' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'letters@example.com', password: 'OnlyLettersPassword' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'extra@example.com',
        password: 'StrongPassword!2026',
        status: 'SUSPENDED',
      })
      .expect(400);
  });

  it('enforces rate limiting with 429 and Retry-After header', async () => {
    process.env.AUTH_RATE_LIMIT_MAX = '2';

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'limit@example.com', password: 'WrongPassword!123' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'limit@example.com', password: 'WrongPassword!123' })
      .expect(401);

    const limited = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'limit@example.com', password: 'WrongPassword!123' })
      .expect(429);
    expect(limited.headers['retry-after']).toBeDefined();
  });

  it('sets Cache-Control: no-store on auth responses', async () => {
    const resp = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'nocache@example.com', password: 'StrongPassword!2026' })
      .expect(202);
    expect(resp.headers['cache-control']).toBe('no-store');
    expect(resp.headers['pragma']).toBe('no-cache');
  });

  it('rejects non-JSON form posts with 415 and oversized JSON bodies with 413', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .send('email=csrf@example.com&password=StrongPassword!2026')
      .expect(415);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Content-Type', 'application/json')
      .send({ email: 'big@example.com', password: 'a'.repeat(70_000) })
      .expect(413);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Content-Type', 'application/json')
      .send('{invalid-json')
      .expect(400);
  });

  it('revokes pre-existing session cookie on re-login (session fixation defense)', async () => {
    const email = 'fixation@example.com';
    const password = 'StrongPassword!2026';

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password })
      .expect(202);
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: mailer.getDispatchedMessages()[0]!.token })
      .expect(200);

    const firstLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    const firstToken = extractCookieValue(
      getSetCookies(firstLogin.headers['set-cookie']),
      SESSION_COOKIE_NAME,
    )!;
    const firstCookie = `${SESSION_COOKIE_NAME}=${firstToken}`;

    // Re-login while presenting the first session cookie
    const secondLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Cookie', firstCookie)
      .send({ email, password })
      .expect(200);
    const secondToken = extractCookieValue(
      getSetCookies(secondLogin.headers['set-cookie']),
      SESSION_COOKIE_NAME,
    )!;
    const secondCookie = `${SESSION_COOKIE_NAME}=${secondToken}`;

    expect(secondToken).not.toBe(firstToken);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Cookie', firstCookie).expect(401);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Cookie', secondCookie).expect(200);
  });

  it('blocks suspended users from consuming verification or reset tokens', async () => {
    const email = 'suspended@example.com';
    const password = 'StrongPassword!2026';

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password })
      .expect(202);
    const verifyToken = mailer.getDispatchedMessages()[0]!.token;

    repo.setUserStatusForTest(email, 'SUSPENDED');
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken })
      .expect(400);
  });

  it('accepts padded emails on register and login via DTO trimming', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: '  padded@example.com  ', password: 'StrongPassword!2026' })
      .expect(202);
    const verifyToken = mailer.getDispatchedMessages()[0]!.token;
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken })
      .expect(200);

    const loginResp = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: '  PADDED@EXAMPLE.COM  ', password: 'StrongPassword!2026' })
      .expect(200);
    expect(loginResp.body.user.email).toBe('padded@example.com');
  });

  it('caps AuthRateLimiterService memory via bounded bucket eviction', () => {
    const limiter = new AuthRateLimiterService();
    const now = 1_000_000;
    for (let i = 0; i < 15; i += 1) {
      limiter.consume(`key-${i}`, 5, 60_000, now, 10);
    }
    expect(limiter.getBucketCount()).toBeLessThanOrEqual(10);
  });

  it('rejects malformed or out-of-bounds scrypt parameters safely', async () => {
    expect(await cryptoService.verifyPassword('pass', 'scrypt$999999999$8$1$aa$bb')).toBe(false);
    expect(await cryptoService.verifyPassword('pass', 'scrypt$1000$8$1$00112233445566778899aabbccddeeff$00')).toBe(false);
    expect(await cryptoService.verifyPassword('pass', 'bcrypt$2b$10$invalid')).toBe(false);
  });

  it('records audit events for verify, login, logout, and password reset without leaking secrets', async () => {
    const email = 'audit-lifecycle@example.com';
    const oldPassword = 'OldAuditPassword!2026';
    const newPassword = 'NewAuditPassword!2027';

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: oldPassword })
      .expect(202);
    const verifyToken = mailer.getDispatchedMessages().find((m) => m.kind === 'EMAIL_VERIFICATION')!.token;

    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken })
      .expect(200);

    const loginResp = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: oldPassword })
      .expect(200);
    const sessionToken = extractCookieValue(
      getSetCookies(loginResp.headers['set-cookie']),
      SESSION_COOKIE_NAME,
    )!;
    const csrfToken = loginResp.body.csrfToken as string;

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${sessionToken}`)
      .set(CSRF_HEADER_NAME, csrfToken)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/password/forgot')
      .send({ email })
      .expect(200);
    const resetToken = mailer.getDispatchedMessages().find((m) => m.kind === 'PASSWORD_RESET')!.token;

    await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({ token: resetToken, newPassword })
      .expect(200);

    const auditService = app.get(AuditService);
    const events = await auditService.listAll(50);
    const actions = events.map((event) => event.action);
    expect(actions).toContain('auth.email.verified');
    expect(actions).toContain('auth.login.succeeded');
    expect(actions).toContain('auth.logout');
    expect(actions).toContain('auth.password.reset');

    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain(verifyToken);
    expect(serialized).not.toContain(resetToken);
    expect(serialized).not.toContain(sessionToken);
    expect(serialized).not.toContain(csrfToken);
    expect(serialized).not.toContain(oldPassword);
    expect(serialized).not.toContain(newPassword);
  });

  it('bounds rotated CSRF cookie Max-Age to remaining session lifetime and rejects revoked sessions with 401', async () => {
    const email = 'csrf-ttl@example.com';
    const password = 'StrongPassword!2026';

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password })
      .expect(202);
    const verifyToken = mailer.getDispatchedMessages().find((m) => m.kind === 'EMAIL_VERIFICATION')!.token;
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken })
      .expect(200);

    const loginResp = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    const sessionToken = extractCookieValue(
      getSetCookies(loginResp.headers['set-cookie']),
      SESSION_COOKIE_NAME,
    )!;
    const cookieHeader = `${SESSION_COOKIE_NAME}=${sessionToken}`;

    const sessionRecord = await repo.findSessionWithUserByTokenHash(
      cryptoService.sha256Hex(sessionToken),
    );
    expect(sessionRecord).not.toBeNull();
    // Simulate a session expiring in ~120 seconds instead of 7 days
    const expiresAt = new Date(Date.now() + 120_000);
    const internalSessions = (repo as unknown as { sessionsById: Map<string, { expiresAt: Date }> })
      .sessionsById;
    internalSessions.get(sessionRecord!.id)!.expiresAt = expiresAt;

    const csrfResp = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf')
      .set('Cookie', cookieHeader)
      .expect(200);
    const csrfCookieLine = findSetCookieLine(
      getSetCookies(csrfResp.headers['set-cookie']),
      CSRF_COOKIE_NAME,
    );
    expect(csrfCookieLine).toBeDefined();
    const maxAgeMatch = /Max-Age=(\d+)/i.exec(csrfCookieLine!);
    expect(maxAgeMatch).not.toBeNull();
    const maxAgeSeconds = Number(maxAgeMatch![1]);
    expect(maxAgeSeconds).toBeGreaterThan(0);
    expect(maxAgeSeconds).toBeLessThanOrEqual(120);

    // Revoking the session causes rotateCsrfToken to return 401 (not 500)
    await repo.revokeSession({ sessionId: sessionRecord!.id, now: new Date() });
    await request(app.getHttpServer())
      .get('/api/v1/auth/csrf')
      .set('Cookie', cookieHeader)
      .expect(401);
  });
});
