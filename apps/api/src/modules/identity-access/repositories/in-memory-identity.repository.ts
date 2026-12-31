import { Injectable } from '@nestjs/common';
import { AccountStatus, AuthTokenPurpose } from '@sentinel/contracts';
import { randomUUID } from 'node:crypto';
import {
  DuplicateEmailError,
  IdentityActionTokenRecord,
  IdentityRepository,
  IdentitySessionRecord,
  IdentityUserRecord,
} from './identity.repository';

@Injectable()
export class InMemoryIdentityRepository implements IdentityRepository {
  private readonly usersById = new Map<string, IdentityUserRecord>();
  private readonly userIdsByEmail = new Map<string, string>();
  private readonly sessionsById = new Map<string, IdentitySessionRecord>();
  private readonly sessionIdsByTokenHash = new Map<string, string>();
  private readonly tokensById = new Map<string, IdentityActionTokenRecord>();
  private readonly tokenIdsByHash = new Map<string, string>();

  async findUserByEmail(email: string): Promise<IdentityUserRecord | null> {
    const id = this.userIdsByEmail.get(email);
    if (!id) {
      return null;
    }
    const user = this.usersById.get(id);
    return user ? { ...user } : null;
  }

  async findUserById(id: string): Promise<IdentityUserRecord | null> {
    const user = this.usersById.get(id);
    return user ? { ...user } : null;
  }

  async findUsersByIds(ids: string[]): Promise<IdentityUserRecord[]> {
    const results: IdentityUserRecord[] = [];
    for (const id of ids) {
      const user = this.usersById.get(id);
      if (user) {
        results.push({ ...user });
      }
    }
    return results;
  }

  async createUserWithVerificationToken(input: {
    email: string;
    passwordHash: string;
    isPlatformOperations?: boolean;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<IdentityUserRecord> {
    if (this.userIdsByEmail.has(input.email)) {
      throw new DuplicateEmailError();
    }
    const now = new Date();
    const user: IdentityUserRecord = {
      id: randomUUID(),
      email: input.email,
      passwordHash: input.passwordHash,
      status: 'ACTIVE',
      emailVerifiedAt: null,
      isPlatformOperations: input.isPlatformOperations ?? false,
      mfaSecretEncrypted: null,
      mfaPendingSecretEncrypted: null,
      mfaEnabledAt: null,
      mfaLastUsedStep: null,
      createdAt: now,
      updatedAt: now,
    };
    this.usersById.set(user.id, user);
    this.userIdsByEmail.set(user.email, user.id);

    const token: IdentityActionTokenRecord = {
      id: randomUUID(),
      userId: user.id,
      purpose: 'EMAIL_VERIFICATION',
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      consumedAt: null,
      createdAt: now,
    };
    this.tokensById.set(token.id, token);
    this.tokenIdsByHash.set(token.tokenHash, token.id);
    return { ...user };
  }

  async replaceUnconsumedActionToken(input: {
    userId: string;
    purpose: AuthTokenPurpose;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<void> {
    for (const token of this.tokensById.values()) {
      if (token.userId === input.userId && token.purpose === input.purpose && !token.consumedAt) {
        token.consumedAt = input.now;
      }
    }
    const newToken: IdentityActionTokenRecord = {
      id: randomUUID(),
      userId: input.userId,
      purpose: input.purpose,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      consumedAt: null,
      createdAt: input.now,
    };
    this.tokensById.set(newToken.id, newToken);
    this.tokenIdsByHash.set(newToken.tokenHash, newToken.id);
  }

  async findActionTokenByHash(
    tokenHash: string,
  ): Promise<(IdentityActionTokenRecord & { user: IdentityUserRecord }) | null> {
    const tokenId = this.tokenIdsByHash.get(tokenHash);
    if (!tokenId) {
      return null;
    }
    const token = this.tokensById.get(tokenId);
    if (!token) {
      return null;
    }
    const user = this.usersById.get(token.userId);
    if (!user) {
      return null;
    }
    return { ...token, user: { ...user } };
  }

  async consumeVerificationTokenAndVerifyUser(input: {
    tokenId: string;
    userId: string;
    now: Date;
  }): Promise<boolean> {
    const token = this.tokensById.get(input.tokenId);
    const user = this.usersById.get(input.userId);
    if (
      !token ||
      !user ||
      token.userId !== input.userId ||
      token.purpose !== 'EMAIL_VERIFICATION' ||
      token.consumedAt !== null ||
      token.expiresAt.getTime() <= input.now.getTime()
    ) {
      return false;
    }

    for (const item of this.tokensById.values()) {
      if (
        item.userId === input.userId &&
        item.purpose === 'EMAIL_VERIFICATION' &&
        item.consumedAt === null
      ) {
        item.consumedAt = input.now;
      }
    }
    user.emailVerifiedAt = input.now;
    user.updatedAt = input.now;
    return true;
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    csrfTokenHash: string;
    expiresAt: Date;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<IdentitySessionRecord> {
    const now = new Date();
    const session: IdentitySessionRecord = {
      id: randomUUID(),
      userId: input.userId,
      tokenHash: input.tokenHash,
      csrfTokenHash: input.csrfTokenHash,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      mfaVerifiedAt: null,
      expiresAt: input.expiresAt,
      revokedAt: null,
      lastSeenAt: now,
      createdAt: now,
    };
    this.sessionsById.set(session.id, session);
    this.sessionIdsByTokenHash.set(session.tokenHash, session.id);
    return { ...session };
  }

  async findSessionWithUserByTokenHash(
    tokenHash: string,
  ): Promise<(IdentitySessionRecord & { user: IdentityUserRecord }) | null> {
    const sessionId = this.sessionIdsByTokenHash.get(tokenHash);
    if (!sessionId) {
      return null;
    }
    const session = this.sessionsById.get(sessionId);
    if (!session) {
      return null;
    }
    const user = this.usersById.get(session.userId);
    if (!user) {
      return null;
    }
    return { ...session, user: { ...user } };
  }

  async updateSessionCsrfTokenHash(input: {
    sessionId: string;
    csrfTokenHash: string;
    now: Date;
  }): Promise<boolean> {
    const session = this.sessionsById.get(input.sessionId);
    if (!session || session.revokedAt !== null) {
      return false;
    }
    session.csrfTokenHash = input.csrfTokenHash;
    session.lastSeenAt = input.now;
    return true;
  }

  async revokeSession(input: { sessionId: string; now: Date }): Promise<void> {
    const session = this.sessionsById.get(input.sessionId);
    if (session && session.revokedAt === null) {
      session.revokedAt = input.now;
    }
  }

  async revokeSessionByTokenHash(input: { tokenHash: string; now: Date }): Promise<void> {
    const sessionId = this.sessionIdsByTokenHash.get(input.tokenHash);
    if (!sessionId) {
      return;
    }
    const session = this.sessionsById.get(sessionId);
    if (session && session.revokedAt === null) {
      session.revokedAt = input.now;
    }
  }

  async consumeResetTokenUpdatePasswordAndRevokeSessions(input: {
    tokenId: string;
    userId: string;
    newPasswordHash: string;
    now: Date;
  }): Promise<boolean> {
    const token = this.tokensById.get(input.tokenId);
    const user = this.usersById.get(input.userId);
    if (
      !token ||
      !user ||
      token.userId !== input.userId ||
      token.purpose !== 'PASSWORD_RESET' ||
      token.consumedAt !== null ||
      token.expiresAt.getTime() <= input.now.getTime()
    ) {
      return false;
    }

    for (const item of this.tokensById.values()) {
      if (
        item.userId === input.userId &&
        item.purpose === 'PASSWORD_RESET' &&
        item.consumedAt === null
      ) {
        item.consumedAt = input.now;
      }
    }

    user.passwordHash = input.newPasswordHash;
    user.updatedAt = input.now;

    for (const session of this.sessionsById.values()) {
      if (session.userId === input.userId && session.revokedAt === null) {
        session.revokedAt = input.now;
      }
    }

    return true;
  }

  async setPendingMfaSecret(input: {
    userId: string;
    encryptedSecret: string;
    now: Date;
  }): Promise<void> {
    const user = this.usersById.get(input.userId);
    if (user) {
      user.mfaPendingSecretEncrypted = input.encryptedSecret;
      user.updatedAt = input.now;
    }
  }

  async confirmMfaAndVerifySession(input: {
    userId: string;
    sessionId: string;
    encryptedSecret: string;
    matchedStep: number;
    now: Date;
  }): Promise<boolean> {
    const user = this.usersById.get(input.userId);
    if (
      !user ||
      user.mfaEnabledAt !== null ||
      user.mfaPendingSecretEncrypted !== input.encryptedSecret ||
      (user.mfaLastUsedStep !== null && user.mfaLastUsedStep >= input.matchedStep)
    ) {
      return false;
    }

    user.mfaSecretEncrypted = input.encryptedSecret;
    user.mfaPendingSecretEncrypted = null;
    user.mfaEnabledAt = input.now;
    user.mfaLastUsedStep = input.matchedStep;
    user.updatedAt = input.now;

    const session = this.sessionsById.get(input.sessionId);
    if (session && session.userId === input.userId && session.revokedAt === null) {
      session.mfaVerifiedAt = input.now;
      session.lastSeenAt = input.now;
    }

    return true;
  }

  async recordMfaVerificationAndMarkSession(input: {
    userId: string;
    sessionId: string;
    matchedStep: number;
    now: Date;
  }): Promise<boolean> {
    const user = this.usersById.get(input.userId);
    if (
      !user ||
      user.mfaEnabledAt === null ||
      (user.mfaLastUsedStep !== null && user.mfaLastUsedStep >= input.matchedStep)
    ) {
      return false;
    }

    user.mfaLastUsedStep = input.matchedStep;
    user.updatedAt = input.now;

    const session = this.sessionsById.get(input.sessionId);
    if (session && session.userId === input.userId && session.revokedAt === null) {
      session.mfaVerifiedAt = input.now;
      session.lastSeenAt = input.now;
    }

    return true;
  }

  expireActionTokenForTest(tokenHash: string, expiredAt: Date): void {
    const id = this.tokenIdsByHash.get(tokenHash);
    if (!id) {
      return;
    }
    const token = this.tokensById.get(id);
    if (token) {
      token.expiresAt = expiredAt;
    }
  }

  setUserStatusForTest(email: string, status: AccountStatus): void {
    const userId = this.userIdsByEmail.get(email);
    if (!userId) {
      return;
    }
    const user = this.usersById.get(userId);
    if (user) {
      user.status = status;
    }
  }

  setPlatformOperationsForTest(email: string, isPlatformOperations: boolean): void {
    const userId = this.userIdsByEmail.get(email);
    if (!userId) {
      return;
    }
    const user = this.usersById.get(userId);
    if (user) {
      user.isPlatformOperations = isPlatformOperations;
    }
  }
}
