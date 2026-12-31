import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import {
  DuplicateHandleError,
  ResearcherProfileRecord,
  ResearcherProfileRepository,
  UpsertResearcherProfileInput,
} from './researcher-profile.repository';

@Injectable()
export class PrismaResearcherProfileRepository implements ResearcherProfileRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByUserId(userId: string): Promise<ResearcherProfileRecord | null> {
    return this.prisma.researcherProfile.findUnique({ where: { userId } });
  }

  findPublicByHandle(handle: string): Promise<ResearcherProfileRecord | null> {
    return this.prisma.researcherProfile.findFirst({
      where: { handle, isPublic: true },
    });
  }

  async upsertByUserId(input: UpsertResearcherProfileInput): Promise<ResearcherProfileRecord> {
    try {
      return await this.prisma.researcherProfile.upsert({
        where: { userId: input.userId },
        create: {
          userId: input.userId,
          handle: input.handle,
          displayName: input.displayName,
          bio: input.bio,
          websiteUrl: input.websiteUrl,
          isPublic: input.isPublic,
          legalName: input.legalName,
          countryCode: input.countryCode,
          payoutContactEmail: input.payoutContactEmail,
          taxResidenceNote: input.taxResidenceNote,
        },
        update: {
          handle: input.handle,
          displayName: input.displayName,
          bio: input.bio,
          websiteUrl: input.websiteUrl,
          isPublic: input.isPublic,
          legalName: input.legalName,
          countryCode: input.countryCode,
          payoutContactEmail: input.payoutContactEmail,
          taxResidenceNote: input.taxResidenceNote,
          updatedAt: input.now,
        },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new DuplicateHandleError();
      }
      throw error;
    }
  }
}
