import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthTokenPurpose } from '@sentinel/contracts';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import {
  DuplicateEmailError,
  IdentityActionTokenRecord,
  IdentityRepository,
  IdentitySessionRecord,
  IdentityUserRecord,
} from './identity.repository';

@Injectable()
export class PrismaIdentityRepository implements IdentityRepository {
  constructor(private readonly prisma: PrismaService) {}

  findUserByEmail(email: string): Promise<IdentityUserRecord | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findUserById(id: string): Promise<IdentityUserRecord | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findUsersByIds(ids: string[]): Promise<IdentityUserRecord[]> {
    if (ids.length === 0) {
      return Promise.resolve([]);
    }
    return this.prisma.user.findMany({ where: { id: { in: ids } } });
  }

  async createUserWithVerificationToken(input: {
    email: string;
    passwordHash: string;
    isPlatformOperations?: boolean;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<IdentityUserRecord> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: input.email,
            passwordHash: input.passwordHash,
            status: 'ACTIVE',
            isPlatformOperations: input.isPlatformOperations ?? false,
          },
        });
        await tx.authActionToken.create({
          data: {
            userId: user.id,
            purpose: 'EMAIL_VERIFICATION',
            tokenHash: input.tokenHash,
            expiresAt: input.expiresAt,
          },
        });
        return user;
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new DuplicateEmailError();
      }
      throw error;
    }
  }

  async replaceUnconsumedActionToken(input: {
    userId: string;
    purpose: AuthTokenPurpose;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.authActionToken.updateMany({
        where: {
          userId: input.userId,
          purpose: input.purpose,
          consumedAt: null,
        },
        data: { consumedAt: input.now },
      });
      await tx.authActionToken.create({
        data: {
          userId: input.userId,
          purpose: input.purpose,
          tokenHash: input.tokenHash,
          expiresAt: input.expiresAt,
        },
      });
    });
  }

  findActionTokenByHash(
    tokenHash: string,
  ): Promise<(IdentityActionTokenRecord & { user: IdentityUserRecord }) | null> {
    return this.prisma.authActionToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  }

  consumeVerificationTokenAndVerifyUser(input: {
    tokenId: string;
    userId: string;
    now: Date;
  }): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.authActionToken.updateMany({
        where: {
          id: input.tokenId,
          userId: input.userId,
          purpose: 'EMAIL_VERIFICATION',
          consumedAt: null,
          expiresAt: { gt: input.now },
        },
        data: { consumedAt: input.now },
      });
      if (updated.count !== 1) {
        return false;
      }

      await tx.authActionToken.updateMany({
        where: {
          userId: input.userId,
          purpose: 'EMAIL_VERIFICATION',
          consumedAt: null,
        },
        data: { consumedAt: input.now },
      });

      await tx.user.update({
        where: { id: input.userId },
        data: { emailVerifiedAt: input.now },
      });

      return true;
    });
  }

  createSession(input: {
    userId: string;
    tokenHash: string;
    csrfTokenHash: string;
    expiresAt: Date;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<IdentitySessionRecord> {
    return this.prisma.userSession.create({
      data: {
        userId: input.userId,
        tokenHash: input.tokenHash,
        csrfTokenHash: input.csrfTokenHash,
        expiresAt: input.expiresAt,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  }

  findSessionWithUserByTokenHash(
    tokenHash: string,
  ): Promise<(IdentitySessionRecord & { user: IdentityUserRecord }) | null> {
    return this.prisma.userSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  }

  async updateSessionCsrfTokenHash(input: {
    sessionId: string;
    csrfTokenHash: string;
    now: Date;
  }): Promise<boolean> {
    const updated = await this.prisma.userSession.updateMany({
      where: { id: input.sessionId, revokedAt: null },
      data: { csrfTokenHash: input.csrfTokenHash, lastSeenAt: input.now },
    });
    return updated.count === 1;
  }

  async revokeSession(input: { sessionId: string; now: Date }): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { id: input.sessionId, revokedAt: null },
      data: { revokedAt: input.now },
    });
  }

  async revokeSessionByTokenHash(input: { tokenHash: string; now: Date }): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { tokenHash: input.tokenHash, revokedAt: null },
      data: { revokedAt: input.now },
    });
  }

  consumeResetTokenUpdatePasswordAndRevokeSessions(input: {
    tokenId: string;
    userId: string;
    newPasswordHash: string;
    now: Date;
  }): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.authActionToken.updateMany({
        where: {
          id: input.tokenId,
          userId: input.userId,
          purpose: 'PASSWORD_RESET',
          consumedAt: null,
          expiresAt: { gt: input.now },
        },
        data: { consumedAt: input.now },
      });
      if (updated.count !== 1) {
        return false;
      }

      await tx.authActionToken.updateMany({
        where: {
          userId: input.userId,
          purpose: 'PASSWORD_RESET',
          consumedAt: null,
        },
        data: { consumedAt: input.now },
      });

      await tx.user.update({
        where: { id: input.userId },
        data: { passwordHash: input.newPasswordHash },
      });

      await tx.userSession.updateMany({
        where: {
          userId: input.userId,
          revokedAt: null,
        },
        data: { revokedAt: input.now },
      });

      return true;
    });
  }

  async setPendingMfaSecret(input: {
    userId: string;
    encryptedSecret: string;
    now: Date;
  }): Promise<void> {
    await this.prisma.user.update({
      where: { id: input.userId },
      data: {
        mfaPendingSecretEncrypted: input.encryptedSecret,
        updatedAt: input.now,
      },
    });
  }

  confirmMfaAndVerifySession(input: {
    userId: string;
    sessionId: string;
    encryptedSecret: string;
    matchedStep: number;
    now: Date;
  }): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: {
          id: input.userId,
          mfaEnabledAt: null,
          mfaPendingSecretEncrypted: input.encryptedSecret,
          OR: [{ mfaLastUsedStep: null }, { mfaLastUsedStep: { lt: input.matchedStep } }],
        },
        data: {
          mfaSecretEncrypted: input.encryptedSecret,
          mfaPendingSecretEncrypted: null,
          mfaEnabledAt: input.now,
          mfaLastUsedStep: input.matchedStep,
          updatedAt: input.now,
        },
      });
      if (updated.count !== 1) {
        return false;
      }

      await tx.userSession.updateMany({
        where: { id: input.sessionId, userId: input.userId, revokedAt: null },
        data: { mfaVerifiedAt: input.now, lastSeenAt: input.now },
      });

      return true;
    });
  }

  recordMfaVerificationAndMarkSession(input: {
    userId: string;
    sessionId: string;
    matchedStep: number;
    now: Date;
  }): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: {
          id: input.userId,
          mfaEnabledAt: { not: null },
          OR: [{ mfaLastUsedStep: null }, { mfaLastUsedStep: { lt: input.matchedStep } }],
        },
        data: {
          mfaLastUsedStep: input.matchedStep,
          updatedAt: input.now,
        },
      });
      if (updated.count !== 1) {
        return false;
      }

      await tx.userSession.updateMany({
        where: { id: input.sessionId, userId: input.userId, revokedAt: null },
        data: { mfaVerifiedAt: input.now, lastSeenAt: input.now },
      });

      return true;
    });
  }
}
