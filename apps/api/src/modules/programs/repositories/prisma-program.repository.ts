import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  AdminAssetVerificationDecisionDto,
  AssetTypeDto,
  AssetVerificationMethodDto,
  AssetVerificationStatusDto,
  ProgramStatusDto,
  ProgramVisibilityDto,
  ScopeRuleItemDto,
} from '@sentinel/contracts';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import {
  AssetVerificationRecord,
  ConcurrentVersionConflictError,
  DuplicateProgramAssetError,
  DuplicateProgramSlugError,
  ProgramAssetRecord,
  ProgramRecord,
  ProgramRepository,
  ProgramStatusConflictError,
  ProgramVersionRecord,
} from './program.repository';

function toVersionRecord(row: {
  id: string;
  organizationId: string;
  programId: string;
  versionNumber: number;
  scopeSummary: string;
  exclusions: string;
  rules: string;
  safeHarborText: string;
  rewardPolicy: string;
  scopeSnapshot: Prisma.JsonValue;
  createdByUserId: string;
  createdAt: Date;
}): ProgramVersionRecord {
  return {
    ...row,
    scopeSnapshot: Array.isArray(row.scopeSnapshot)
      ? (row.scopeSnapshot as unknown as ScopeRuleItemDto[])
      : [],
  };
}

@Injectable()
export class PrismaProgramRepository implements ProgramRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createProgram(input: {
    organizationId: string;
    name: string;
    slug: string;
    summary: string;
    visibility: ProgramVisibilityDto;
    createdByUserId: string;
  }): Promise<ProgramRecord> {
    try {
      return await this.prisma.program.create({
        data: {
          organizationId: input.organizationId,
          name: input.name,
          slug: input.slug,
          summary: input.summary,
          visibility: input.visibility,
          status: 'DRAFT',
          createdByUserId: input.createdByUserId,
        },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new DuplicateProgramSlugError();
      }
      throw error;
    }
  }

  listProgramsByOrganization(organizationId: string, limit: number): Promise<ProgramRecord[]> {
    return this.prisma.program.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  findProgramInOrganization(
    organizationId: string,
    programId: string,
  ): Promise<ProgramRecord | null> {
    return this.prisma.program.findFirst({
      where: { id: programId, organizationId },
    });
  }

  async updateProgramDraft(input: {
    organizationId: string;
    programId: string;
    name?: string;
    summary?: string;
    visibility?: ProgramVisibilityDto;
    now: Date;
  }): Promise<ProgramRecord | null> {
    const existing = await this.prisma.program.findFirst({
      where: { id: input.programId, organizationId: input.organizationId },
    });
    if (!existing) {
      return null;
    }
    try {
      return await this.prisma.program.update({
        where: { id: existing.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.summary !== undefined ? { summary: input.summary } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
          updatedAt: input.now,
        },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  }

  async addProgramAsset(input: {
    organizationId: string;
    programId: string;
    assetType: AssetTypeDto;
    identifier: string;
    inScope: boolean;
    notes: string;
    verificationToken: string;
  }): Promise<ProgramAssetRecord> {
    try {
      return await this.prisma.programAsset.create({
        data: {
          organizationId: input.organizationId,
          programId: input.programId,
          assetType: input.assetType,
          identifier: input.identifier,
          inScope: input.inScope,
          notes: input.notes,
          verificationStatus: 'UNVERIFIED',
          verificationToken: input.verificationToken,
        },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new DuplicateProgramAssetError();
      }
      throw error;
    }
  }

  listProgramAssets(organizationId: string, programId: string): Promise<ProgramAssetRecord[]> {
    return this.prisma.programAsset.findMany({
      where: { organizationId, programId },
      orderBy: { createdAt: 'asc' },
    });
  }

  findAssetInOrganization(
    organizationId: string,
    programId: string,
    assetId: string,
  ): Promise<ProgramAssetRecord | null> {
    return this.prisma.programAsset.findFirst({
      where: { id: assetId, programId, organizationId },
    });
  }

  recordVerificationResult(input: {
    organizationId: string;
    assetId: string;
    method: AssetVerificationMethodDto;
    status: AssetVerificationStatusDto;
    challengeToken: string;
    detail: string;
    checkedByUserId: string;
    proofNote?: string | null;
    now: Date;
  }): Promise<{ asset: ProgramAssetRecord; attempt: AssetVerificationRecord } | null> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.programAsset.findFirst({
        where: { id: input.assetId, organizationId: input.organizationId },
      });
      if (!existing) {
        return null;
      }

      try {
        const asset = await tx.programAsset.update({
          where: { id: existing.id },
          data: {
            verificationMethod: input.method,
            verificationStatus: input.status,
            verificationProofNote:
              input.proofNote !== undefined ? input.proofNote : existing.verificationProofNote,
            verifiedAt: input.status === 'VERIFIED' ? input.now : null,
            verifiedByUserId: input.status === 'VERIFIED' ? input.checkedByUserId : null,
            verificationDecisionReason: input.detail.slice(0, 500),
            lastCheckedAt: input.now,
            updatedAt: input.now,
          },
        });
        const attempt = await tx.assetVerification.create({
          data: {
            organizationId: input.organizationId,
            assetId: existing.id,
            method: input.method,
            status: input.status,
            challengeToken: input.challengeToken,
            detail: input.detail.slice(0, 500),
            checkedByUserId: input.checkedByUserId,
          },
        });
        return { asset, attempt };
      } catch (error: unknown) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
          return null;
        }
        throw error;
      }
    });
  }

  listAssetsByStatus(
    status: AssetVerificationStatusDto | undefined,
    limit: number,
  ): Promise<ProgramAssetRecord[]> {
    return this.prisma.programAsset.findMany({
      where: status ? { verificationStatus: status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  applyAdminAssetDecision(input: {
    assetId: string;
    decision: AdminAssetVerificationDecisionDto;
    reviewerUserId: string;
    reason: string;
    now: Date;
  }): Promise<{
    previousStatus: AssetVerificationStatusDto;
    asset: ProgramAssetRecord;
  } | null> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.programAsset.findUnique({ where: { id: input.assetId } });
      if (!existing) {
        return null;
      }
      try {
        const asset = await tx.programAsset.update({
          where: { id: existing.id },
          data: {
            verificationStatus: input.decision,
            verificationMethod: 'MANUAL_REVIEW',
            verifiedAt: input.decision === 'VERIFIED' ? input.now : null,
            verifiedByUserId: input.reviewerUserId,
            verificationDecisionReason: input.reason.slice(0, 500),
            lastCheckedAt: input.now,
            updatedAt: input.now,
          },
        });
        await tx.assetVerification.create({
          data: {
            organizationId: existing.organizationId,
            assetId: existing.id,
            method: 'MANUAL_REVIEW',
            status: input.decision,
            challengeToken: existing.verificationToken,
            detail: input.reason.slice(0, 500),
            checkedByUserId: input.reviewerUserId,
          },
        });
        return { previousStatus: existing.verificationStatus, asset };
      } catch (error: unknown) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
          return null;
        }
        throw error;
      }
    });
  }

  createProgramVersion(input: {
    organizationId: string;
    programId: string;
    scopeSummary: string;
    exclusions: string;
    rules: string;
    safeHarborText: string;
    rewardPolicy: string;
    scopeSnapshot: ScopeRuleItemDto[];
    createdByUserId: string;
    now: Date;
  }): Promise<ProgramVersionRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const program = await tx.program.findFirst({
        where: { id: input.programId, organizationId: input.organizationId },
      });
      if (!program) {
        return null;
      }

      const latest = await tx.programVersion.findFirst({
        where: { programId: input.programId },
        orderBy: { versionNumber: 'desc' },
        select: { versionNumber: true },
      });
      const nextVersionNumber = (latest?.versionNumber ?? 0) + 1;

      let created;
      try {
        created = await tx.programVersion.create({
          data: {
            organizationId: input.organizationId,
            programId: input.programId,
            versionNumber: nextVersionNumber,
            scopeSummary: input.scopeSummary,
            exclusions: input.exclusions,
            rules: input.rules,
            safeHarborText: input.safeHarborText,
            rewardPolicy: input.rewardPolicy,
            scopeSnapshot: input.scopeSnapshot as unknown as Prisma.InputJsonValue,
            createdByUserId: input.createdByUserId,
          },
        });
      } catch (error: unknown) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new ConcurrentVersionConflictError();
        }
        throw error;
      }

      await tx.program.update({
        where: { id: program.id },
        data: {
          activeVersionId: created.id,
          activeVersionNumber: created.versionNumber,
          updatedAt: input.now,
        },
      });

      return toVersionRecord(created);
    });
  }

  async listProgramVersions(
    organizationId: string,
    programId: string,
    limit: number,
  ): Promise<ProgramVersionRecord[]> {
    const rows = await this.prisma.programVersion.findMany({
      where: { organizationId, programId },
      orderBy: { versionNumber: 'desc' },
      take: limit,
    });
    return rows.map(toVersionRecord);
  }

  async findProgramVersion(
    organizationId: string,
    programId: string,
    versionNumber: number,
  ): Promise<ProgramVersionRecord | null> {
    const row = await this.prisma.programVersion.findFirst({
      where: { organizationId, programId, versionNumber },
    });
    return row ? toVersionRecord(row) : null;
  }

  countProgramVersions(organizationId: string, programId: string): Promise<number> {
    return this.prisma.programVersion.count({
      where: { organizationId, programId },
    });
  }

  findProgramById(programId: string): Promise<ProgramRecord | null> {
    return this.prisma.program.findUnique({ where: { id: programId } });
  }

  listProgramsByStatus(
    status: ProgramStatusDto | undefined,
    limit: number,
  ): Promise<ProgramRecord[]> {
    return this.prisma.program.findMany({
      where: status ? { status } : undefined,
      orderBy: { updatedAt: 'desc' },
      take: limit,
    });
  }

  transitionProgramStatus(input: {
    organizationId: string;
    programId: string;
    expectedFromStatus: ProgramStatusDto;
    nextStatus: ProgramStatusDto;
    reviewDecisionReason?: string | null;
    publishedAt?: Date | null;
    pausedAt?: Date | null;
    closedAt?: Date | null;
    now: Date;
  }): Promise<ProgramRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.program.findFirst({
        where: { id: input.programId, organizationId: input.organizationId },
      });
      if (!existing) {
        return null;
      }

      const updated = await tx.program.updateMany({
        where: {
          id: existing.id,
          organizationId: input.organizationId,
          status: input.expectedFromStatus,
        },
        data: {
          status: input.nextStatus,
          ...(input.reviewDecisionReason !== undefined
            ? { reviewDecisionReason: input.reviewDecisionReason }
            : {}),
          ...(input.publishedAt !== undefined ? { publishedAt: input.publishedAt } : {}),
          ...(input.pausedAt !== undefined ? { pausedAt: input.pausedAt } : {}),
          ...(input.closedAt !== undefined ? { closedAt: input.closedAt } : {}),
          updatedAt: input.now,
        },
      });
      if (updated.count !== 1) {
        throw new ProgramStatusConflictError();
      }

      return tx.program.findUnique({ where: { id: existing.id } });
    });
  }
}
