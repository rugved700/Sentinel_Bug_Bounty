import { AccountStatus, AuthTokenPurpose } from '@sentinel/contracts';

export const IDENTITY_REPOSITORY = Symbol('IDENTITY_REPOSITORY');

export class DuplicateEmailError extends Error {
  constructor() {
    super('User email already exists');
    this.name = 'DuplicateEmailError';
  }
}

export interface IdentityUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  status: AccountStatus;
  emailVerifiedAt: Date | null;
  isPlatformOperations: boolean;
  mfaSecretEncrypted: string | null;
  mfaPendingSecretEncrypted: string | null;
  mfaEnabledAt: Date | null;
  mfaLastUsedStep: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IdentitySessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  csrfTokenHash: string;
  ipAddress: string | null;
  userAgent: string | null;
  mfaVerifiedAt: Date | null;
  expiresAt: Date;
  revokedAt: Date | null;
  lastSeenAt: Date;
  createdAt: Date;
}

export interface IdentityActionTokenRecord {
  id: string;
  userId: string;
  purpose: AuthTokenPurpose;
  tokenHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
}

export interface IdentityRepository {
  findUserByEmail(email: string): Promise<IdentityUserRecord | null>;
  findUserById(id: string): Promise<IdentityUserRecord | null>;
  findUsersByIds(ids: string[]): Promise<IdentityUserRecord[]>;
  createUserWithVerificationToken(input: {
    email: string;
    passwordHash: string;
    isPlatformOperations?: boolean;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<IdentityUserRecord>;
  replaceUnconsumedActionToken(input: {
    userId: string;
    purpose: AuthTokenPurpose;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<void>;
  findActionTokenByHash(
    tokenHash: string,
  ): Promise<(IdentityActionTokenRecord & { user: IdentityUserRecord }) | null>;
  consumeVerificationTokenAndVerifyUser(input: {
    tokenId: string;
    userId: string;
    now: Date;
  }): Promise<boolean>;
  createSession(input: {
    userId: string;
    tokenHash: string;
    csrfTokenHash: string;
    expiresAt: Date;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<IdentitySessionRecord>;
  findSessionWithUserByTokenHash(
    tokenHash: string,
  ): Promise<(IdentitySessionRecord & { user: IdentityUserRecord }) | null>;
  updateSessionCsrfTokenHash(input: {
    sessionId: string;
    csrfTokenHash: string;
    now: Date;
  }): Promise<boolean>;
  revokeSession(input: { sessionId: string; now: Date }): Promise<void>;
  revokeSessionByTokenHash(input: { tokenHash: string; now: Date }): Promise<void>;
  consumeResetTokenUpdatePasswordAndRevokeSessions(input: {
    tokenId: string;
    userId: string;
    newPasswordHash: string;
    now: Date;
  }): Promise<boolean>;
  setPendingMfaSecret(input: {
    userId: string;
    encryptedSecret: string;
    now: Date;
  }): Promise<void>;
  confirmMfaAndVerifySession(input: {
    userId: string;
    sessionId: string;
    encryptedSecret: string;
    matchedStep: number;
    now: Date;
  }): Promise<boolean>;
  recordMfaVerificationAndMarkSession(input: {
    userId: string;
    sessionId: string;
    matchedStep: number;
    now: Date;
  }): Promise<boolean>;
}
