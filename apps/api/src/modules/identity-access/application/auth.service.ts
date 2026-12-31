import {
  BadRequestException,
  Inject,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticatedUserDto, MessageResponse, VerifyEmailResponse } from '@sentinel/contracts';
import {
  EMAIL_VERIFICATION_TTL_MS,
  PASSWORD_RESET_TTL_MS,
  SESSION_TTL_MS,
  isActionTokenUsable,
  isSessionActive,
  isValidEmailFormat,
  normalizeEmail,
  nowUtcIso,
  validatePasswordPolicy,
} from '@sentinel/domain';
import { AUDIT_WRITER_PORT, AuditWriterPort } from '../../audit/ports/audit.port';
import { AuthContext } from '../auth-context';
import { AuthCryptoService } from '../crypto/auth-crypto.service';
import { AUTH_MAILER_PORT, AuthMailerPort } from '../ports/auth-mailer.port';
import {
  DuplicateEmailError,
  IDENTITY_REPOSITORY,
  IdentityRepository,
  IdentitySessionRecord,
  IdentityUserRecord,
} from '../repositories/identity.repository';

export const SESSION_VALIDATOR_PORT = Symbol('SESSION_VALIDATOR_PORT');

export interface SessionValidatorPort {
  validateSessionToken(rawSessionToken: string): Promise<AuthContext | null>;
}

const GENERIC_REGISTER_MESSAGE =
  'If the email address is eligible, a verification email has been sent.';
const GENERIC_FORGOT_PASSWORD_MESSAGE =
  'If an account exists for that email address, a password reset email has been sent.';
const GENERIC_INVALID_CREDENTIALS = 'Invalid credentials or unverified email address.';
const GENERIC_INVALID_VERIFICATION = 'Invalid or expired verification token.';
const GENERIC_INVALID_RESET = 'Invalid or expired password reset token.';

@Injectable()
export class AuthApplicationService implements SessionValidatorPort {
  constructor(
    @Inject(IDENTITY_REPOSITORY) private readonly identityRepository: IdentityRepository,
    @Inject(AUTH_MAILER_PORT) private readonly authMailer: AuthMailerPort,
    private readonly cryptoService: AuthCryptoService,
    @Optional() @Inject(AUDIT_WRITER_PORT) private readonly auditWriter?: AuditWriterPort,
  ) {}

  async register(input: { email: string; password: string }): Promise<MessageResponse> {
    const email = normalizeEmail(input.email);
    if (!isValidEmailFormat(email)) {
      throw new BadRequestException('Please provide a valid email address.');
    }

    const passwordCheck = validatePasswordPolicy(input.password);
    if (!passwordCheck.valid) {
      throw new BadRequestException(passwordCheck.reason);
    }

    const now = new Date();
    // Always hash unconditionally so response timing does not leak account existence
    const passwordHash = await this.cryptoService.hashPassword(input.password);
    const existing = await this.identityRepository.findUserByEmail(email);

    if (!existing) {
      const token = this.cryptoService.generateOpaqueToken();
      const expiresAt = new Date(now.getTime() + EMAIL_VERIFICATION_TTL_MS);
      const bootstrapEmails = (process.env.PLATFORM_OPS_BOOTSTRAP_EMAILS ?? '')
        .split(',')
        .map((item) => normalizeEmail(item))
        .filter((item) => item.length > 0);
      const isPlatformOperations = bootstrapEmails.includes(email);

      try {
        await this.identityRepository.createUserWithVerificationToken({
          email,
          passwordHash,
          isPlatformOperations,
          tokenHash: token.hash,
          expiresAt,
        });
      } catch (error: unknown) {
        if (error instanceof DuplicateEmailError) {
          return { message: GENERIC_REGISTER_MESSAGE };
        }
        throw error;
      }

      await this.authMailer.sendEmailVerification({
        to: email,
        token: token.raw,
        expiresAtUtc: nowUtcIso(expiresAt),
      });

      return { message: GENERIC_REGISTER_MESSAGE };
    }

    if (existing.emailVerifiedAt === null && existing.status === 'ACTIVE') {
      const token = this.cryptoService.generateOpaqueToken();
      const expiresAt = new Date(now.getTime() + EMAIL_VERIFICATION_TTL_MS);

      await this.identityRepository.replaceUnconsumedActionToken({
        userId: existing.id,
        purpose: 'EMAIL_VERIFICATION',
        tokenHash: token.hash,
        expiresAt,
        now,
      });

      await this.authMailer.sendEmailVerification({
        to: existing.email,
        token: token.raw,
        expiresAtUtc: nowUtcIso(expiresAt),
      });
    }

    return { message: GENERIC_REGISTER_MESSAGE };
  }

  async verifyEmail(rawToken: string): Promise<VerifyEmailResponse> {
    const trimmed = rawToken.trim();
    if (!trimmed) {
      throw new BadRequestException(GENERIC_INVALID_VERIFICATION);
    }

    const now = new Date();
    const tokenHash = this.cryptoService.sha256Hex(trimmed);
    const tokenRecord = await this.identityRepository.findActionTokenByHash(tokenHash);

    if (
      !tokenRecord ||
      tokenRecord.purpose !== 'EMAIL_VERIFICATION' ||
      tokenRecord.user.status !== 'ACTIVE' ||
      !isActionTokenUsable(tokenRecord, now)
    ) {
      throw new BadRequestException(GENERIC_INVALID_VERIFICATION);
    }

    const consumed = await this.identityRepository.consumeVerificationTokenAndVerifyUser({
      tokenId: tokenRecord.id,
      userId: tokenRecord.userId,
      now,
    });

    if (!consumed) {
      throw new BadRequestException(GENERIC_INVALID_VERIFICATION);
    }

    await this.auditWriter?.record({
      actorUserId: tokenRecord.userId,
      actorRole: tokenRecord.user.isPlatformOperations ? 'platform_operations' : 'user',
      action: 'auth.email.verified',
      targetType: 'user',
      targetId: tokenRecord.userId,
    });

    return { verified: true, message: 'Email address verified. You may now sign in.' };
  }

  async login(
    input: { email: string; password: string },
    metadata: {
      ipAddress?: string | null;
      userAgent?: string | null;
      existingSessionToken?: string | null;
    },
  ): Promise<{
    user: AuthenticatedUserDto;
    rawSessionToken: string;
    rawCsrfToken: string;
    maxAgeSeconds: number;
  }> {
    const email = normalizeEmail(input.email);
    const user = await this.identityRepository.findUserByEmail(email);

    if (!user) {
      await this.cryptoService.verifyDummyPassword(input.password);
      throw new UnauthorizedException(GENERIC_INVALID_CREDENTIALS);
    }

    const passwordMatches = await this.cryptoService.verifyPassword(input.password, user.passwordHash);
    if (!passwordMatches || user.status !== 'ACTIVE' || user.emailVerifiedAt === null) {
      throw new UnauthorizedException(GENERIC_INVALID_CREDENTIALS);
    }

    const now = new Date();
    // Revoke any pre-existing session cookie in this browser to prevent session fixation
    if (metadata.existingSessionToken) {
      await this.identityRepository.revokeSessionByTokenHash({
        tokenHash: this.cryptoService.sha256Hex(metadata.existingSessionToken),
        now,
      });
    }

    const sessionToken = this.cryptoService.generateOpaqueToken();
    const csrfToken = this.cryptoService.generateOpaqueToken();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

    const createdSession = await this.identityRepository.createSession({
      userId: user.id,
      tokenHash: sessionToken.hash,
      csrfTokenHash: csrfToken.hash,
      expiresAt,
      ipAddress: metadata.ipAddress ? metadata.ipAddress.slice(0, 64) : null,
      userAgent: metadata.userAgent ? metadata.userAgent.slice(0, 512) : null,
    });

    await this.auditWriter?.record({
      actorUserId: user.id,
      actorRole: user.isPlatformOperations ? 'platform_operations' : 'user',
      action: 'auth.login.succeeded',
      targetType: 'user',
      targetId: user.id,
      metadata: { sessionId: createdSession.id },
    });

    return {
      user: this.toAuthenticatedUserDto(user),
      rawSessionToken: sessionToken.raw,
      rawCsrfToken: csrfToken.raw,
      maxAgeSeconds: Math.floor(SESSION_TTL_MS / 1000),
    };
  }

  async validateSessionToken(rawSessionToken: string): Promise<AuthContext | null> {
    if (!rawSessionToken) {
      return null;
    }

    const tokenHash = this.cryptoService.sha256Hex(rawSessionToken);
    const sessionWithUser = await this.identityRepository.findSessionWithUserByTokenHash(tokenHash);
    if (!sessionWithUser) {
      return null;
    }

    const now = new Date();
    if (
      !isSessionActive(sessionWithUser, now) ||
      sessionWithUser.user.status !== 'ACTIVE' ||
      sessionWithUser.user.emailVerifiedAt === null
    ) {
      return null;
    }

    const { user, ...session } = sessionWithUser;
    return { user, session };
  }

  async rotateCsrfToken(
    session: Pick<IdentitySessionRecord, 'id' | 'expiresAt'>,
  ): Promise<{ rawCsrfToken: string; maxAgeSeconds: number }> {
    const now = new Date();
    const csrfToken = this.cryptoService.generateOpaqueToken();
    const updated = await this.identityRepository.updateSessionCsrfTokenHash({
      sessionId: session.id,
      csrfTokenHash: csrfToken.hash,
      now,
    });
    if (!updated) {
      throw new UnauthorizedException('Authentication required.');
    }
    const remainingSeconds = Math.max(
      1,
      Math.floor((session.expiresAt.getTime() - now.getTime()) / 1000),
    );
    return {
      rawCsrfToken: csrfToken.raw,
      maxAgeSeconds: remainingSeconds,
    };
  }

  async logout(auth: AuthContext): Promise<void> {
    await this.identityRepository.revokeSession({ sessionId: auth.session.id, now: new Date() });
    await this.auditWriter?.record({
      actorUserId: auth.user.id,
      actorRole: auth.user.isPlatformOperations ? 'platform_operations' : 'user',
      action: 'auth.logout',
      targetType: 'session',
      targetId: auth.session.id,
    });
  }

  async forgotPassword(rawEmail: string): Promise<MessageResponse> {
    const email = normalizeEmail(rawEmail);
    if (!isValidEmailFormat(email)) {
      return { message: GENERIC_FORGOT_PASSWORD_MESSAGE };
    }

    const user = await this.identityRepository.findUserByEmail(email);
    if (user && user.status === 'ACTIVE') {
      const now = new Date();
      const token = this.cryptoService.generateOpaqueToken();
      const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MS);

      await this.identityRepository.replaceUnconsumedActionToken({
        userId: user.id,
        purpose: 'PASSWORD_RESET',
        tokenHash: token.hash,
        expiresAt,
        now,
      });

      await this.authMailer.sendPasswordReset({
        to: user.email,
        token: token.raw,
        expiresAtUtc: nowUtcIso(expiresAt),
      });
    }

    return { message: GENERIC_FORGOT_PASSWORD_MESSAGE };
  }

  async resetPassword(input: { token: string; newPassword: string }): Promise<MessageResponse> {
    const trimmed = input.token.trim();
    if (!trimmed) {
      throw new BadRequestException(GENERIC_INVALID_RESET);
    }

    const passwordCheck = validatePasswordPolicy(input.newPassword);
    if (!passwordCheck.valid) {
      throw new BadRequestException(passwordCheck.reason);
    }

    const now = new Date();
    const tokenHash = this.cryptoService.sha256Hex(trimmed);
    const tokenRecord = await this.identityRepository.findActionTokenByHash(tokenHash);

    if (
      !tokenRecord ||
      tokenRecord.purpose !== 'PASSWORD_RESET' ||
      tokenRecord.user.status !== 'ACTIVE' ||
      !isActionTokenUsable(tokenRecord, now)
    ) {
      throw new BadRequestException(GENERIC_INVALID_RESET);
    }

    const newPasswordHash = await this.cryptoService.hashPassword(input.newPassword);
    const updated = await this.identityRepository.consumeResetTokenUpdatePasswordAndRevokeSessions({
      tokenId: tokenRecord.id,
      userId: tokenRecord.userId,
      newPasswordHash,
      now,
    });

    if (!updated) {
      throw new BadRequestException(GENERIC_INVALID_RESET);
    }

    await this.auditWriter?.record({
      actorUserId: tokenRecord.userId,
      actorRole: tokenRecord.user.isPlatformOperations ? 'platform_operations' : 'user',
      action: 'auth.password.reset',
      targetType: 'user',
      targetId: tokenRecord.userId,
      metadata: { sessionsRevoked: true },
    });

    return { message: 'Password updated. All existing sessions have been signed out.' };
  }

  toAuthenticatedUserDto(
    user: IdentityUserRecord,
    session?: IdentitySessionRecord,
  ): AuthenticatedUserDto {
    if (!user.emailVerifiedAt) {
      throw new UnauthorizedException(GENERIC_INVALID_CREDENTIALS);
    }
    const mfaEnabled = user.mfaEnabledAt !== null;
    return {
      id: user.id,
      email: user.email,
      status: user.status,
      emailVerifiedAt: nowUtcIso(user.emailVerifiedAt),
      createdAt: nowUtcIso(user.createdAt),
      mfaEnabled,
      mfaVerifiedInSession: Boolean(mfaEnabled && session?.mfaVerifiedAt),
      isPlatformOperations: user.isPlatformOperations,
    };
  }
}
