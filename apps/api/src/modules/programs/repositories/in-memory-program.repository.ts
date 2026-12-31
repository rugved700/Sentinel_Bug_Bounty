import { Injectable } from '@nestjs/common';
import {
  AdminAssetVerificationDecisionDto,
  AssetTypeDto,
  AssetVerificationMethodDto,
  AssetVerificationStatusDto,
  ProgramStatusDto,
  ProgramVisibilityDto,
  ScopeRuleItemDto,
} from '@sentinel/contracts';
import { randomUUID } from 'node:crypto';
import {
  AssetVerificationRecord,
  DuplicateProgramAssetError,
  DuplicateProgramSlugError,
  ProgramAssetRecord,
  ProgramRecord,
  ProgramRepository,
  ProgramStatusConflictError,
  ProgramVersionRecord,
} from './program.repository';

const MAX_IN_MEMORY_ATTEMPTS = 10_000;

@Injectable()
export class InMemoryProgramRepository implements ProgramRepository {
  private readonly programsById = new Map<string, ProgramRecord>();
  private readonly programIdsBySlug = new Map<string, string>();
  private readonly assetsById = new Map<string, ProgramAssetRecord>();
  private readonly versionsById = new Map<string, ProgramVersionRecord>();
  private readonly attempts: AssetVerificationRecord[] = [];

  async createProgram(input: {
    organizationId: string;
    name: string;
    slug: string;
    summary: string;
    visibility: ProgramVisibilityDto;
    createdByUserId: string;
  }): Promise<ProgramRecord> {
    if (this.programIdsBySlug.has(input.slug)) {
      throw new DuplicateProgramSlugError();
    }
    const now = new Date();
    const record: ProgramRecord = {
      id: randomUUID(),
      organizationId: input.organizationId,
      name: input.name,
      slug: input.slug,
      summary: input.summary,
      visibility: input.visibility,
      status: 'DRAFT',
      activeVersionId: null,
      activeVersionNumber: null,
      publishedAt: null,
      pausedAt: null,
      closedAt: null,
      reviewDecisionReason: null,
      createdByUserId: input.createdByUserId,
      createdAt: now,
      updatedAt: now,
    };
    this.programsById.set(record.id, record);
    this.programIdsBySlug.set(record.slug, record.id);
    return { ...record };
  }

  async listProgramsByOrganization(organizationId: string, limit: number): Promise<ProgramRecord[]> {
    return [...this.programsById.values()]
      .filter((p) => p.organizationId === organizationId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map((p) => ({ ...p }));
  }

  async findProgramInOrganization(
    organizationId: string,
    programId: string,
  ): Promise<ProgramRecord | null> {
    const program = this.programsById.get(programId);
    if (!program || program.organizationId !== organizationId) {
      return null;
    }
    return { ...program };
  }

  async updateProgramDraft(input: {
    organizationId: string;
    programId: string;
    name?: string;
    summary?: string;
    visibility?: ProgramVisibilityDto;
    now: Date;
  }): Promise<ProgramRecord | null> {
    const program = this.programsById.get(input.programId);
    if (!program || program.organizationId !== input.organizationId) {
      return null;
    }
    if (input.name !== undefined) program.name = input.name;
    if (input.summary !== undefined) program.summary = input.summary;
    if (input.visibility !== undefined) program.visibility = input.visibility;
    program.updatedAt = input.now;
    return { ...program };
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
    for (const existing of this.assetsById.values()) {
      if (
        existing.programId === input.programId &&
        existing.assetType === input.assetType &&
        existing.identifier === input.identifier
      ) {
        throw new DuplicateProgramAssetError();
      }
    }
    const now = new Date();
    const record: ProgramAssetRecord = {
      id: randomUUID(),
      organizationId: input.organizationId,
      programId: input.programId,
      assetType: input.assetType,
      identifier: input.identifier,
      inScope: input.inScope,
      notes: input.notes,
      verificationStatus: 'UNVERIFIED',
      verificationMethod: null,
      verificationToken: input.verificationToken,
      verificationProofNote: null,
      verifiedAt: null,
      verifiedByUserId: null,
      verificationDecisionReason: null,
      lastCheckedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.assetsById.set(record.id, record);
    return { ...record };
  }

  async listProgramAssets(organizationId: string, programId: string): Promise<ProgramAssetRecord[]> {
    return [...this.assetsById.values()]
      .filter((a) => a.organizationId === organizationId && a.programId === programId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((a) => ({ ...a }));
  }

  async findAssetInOrganization(
    organizationId: string,
    programId: string,
    assetId: string,
  ): Promise<ProgramAssetRecord | null> {
    const asset = this.assetsById.get(assetId);
    if (!asset || asset.organizationId !== organizationId || asset.programId !== programId) {
      return null;
    }
    return { ...asset };
  }

  async recordVerificationResult(input: {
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
    const asset = this.assetsById.get(input.assetId);
    if (!asset || asset.organizationId !== input.organizationId) {
      return null;
    }
    asset.verificationMethod = input.method;
    asset.verificationStatus = input.status;
    if (input.proofNote !== undefined) {
      asset.verificationProofNote = input.proofNote;
    }
    asset.verifiedAt = input.status === 'VERIFIED' ? input.now : null;
    asset.verifiedByUserId = input.status === 'VERIFIED' ? input.checkedByUserId : null;
    asset.verificationDecisionReason = input.detail.slice(0, 500);
    asset.lastCheckedAt = input.now;
    asset.updatedAt = input.now;

    const attempt: AssetVerificationRecord = {
      id: randomUUID(),
      organizationId: input.organizationId,
      assetId: asset.id,
      method: input.method,
      status: input.status,
      challengeToken: input.challengeToken,
      detail: input.detail.slice(0, 500),
      checkedByUserId: input.checkedByUserId,
      createdAt: input.now,
    };
    if (this.attempts.length >= MAX_IN_MEMORY_ATTEMPTS) {
      this.attempts.shift();
    }
    this.attempts.push(attempt);
    return { asset: { ...asset }, attempt: { ...attempt } };
  }

  async listAssetsByStatus(
    status: AssetVerificationStatusDto | undefined,
    limit: number,
  ): Promise<ProgramAssetRecord[]> {
    return [...this.assetsById.values()]
      .filter((a) => (!status ? true : a.verificationStatus === status))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map((a) => ({ ...a }));
  }

  async applyAdminAssetDecision(input: {
    assetId: string;
    decision: AdminAssetVerificationDecisionDto;
    reviewerUserId: string;
    reason: string;
    now: Date;
  }): Promise<{
    previousStatus: AssetVerificationStatusDto;
    asset: ProgramAssetRecord;
  } | null> {
    const asset = this.assetsById.get(input.assetId);
    if (!asset) {
      return null;
    }
    const previousStatus = asset.verificationStatus;
    asset.verificationStatus = input.decision;
    asset.verificationMethod = 'MANUAL_REVIEW';
    asset.verifiedAt = input.decision === 'VERIFIED' ? input.now : null;
    asset.verifiedByUserId = input.reviewerUserId;
    asset.verificationDecisionReason = input.reason.slice(0, 500);
    asset.lastCheckedAt = input.now;
    asset.updatedAt = input.now;

    if (this.attempts.length >= MAX_IN_MEMORY_ATTEMPTS) {
      this.attempts.shift();
    }
    this.attempts.push({
      id: randomUUID(),
      organizationId: asset.organizationId,
      assetId: asset.id,
      method: 'MANUAL_REVIEW',
      status: input.decision,
      challengeToken: asset.verificationToken,
      detail: input.reason.slice(0, 500),
      checkedByUserId: input.reviewerUserId,
      createdAt: input.now,
    });

    return { previousStatus, asset: { ...asset } };
  }

  async createProgramVersion(input: {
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
    const program = this.programsById.get(input.programId);
    if (!program || program.organizationId !== input.organizationId) {
      return null;
    }

    let maxVersion = 0;
    for (const version of this.versionsById.values()) {
      if (version.programId === input.programId && version.versionNumber > maxVersion) {
        maxVersion = version.versionNumber;
      }
    }

    const record: ProgramVersionRecord = {
      id: randomUUID(),
      organizationId: input.organizationId,
      programId: input.programId,
      versionNumber: maxVersion + 1,
      scopeSummary: input.scopeSummary,
      exclusions: input.exclusions,
      rules: input.rules,
      safeHarborText: input.safeHarborText,
      rewardPolicy: input.rewardPolicy,
      scopeSnapshot: input.scopeSnapshot.map((item) => ({ ...item })),
      createdByUserId: input.createdByUserId,
      createdAt: input.now,
    };
    this.versionsById.set(record.id, record);
    program.activeVersionId = record.id;
    program.activeVersionNumber = record.versionNumber;
    program.updatedAt = input.now;
    return { ...record, scopeSnapshot: record.scopeSnapshot.map((item) => ({ ...item })) };
  }

  async listProgramVersions(
    organizationId: string,
    programId: string,
    limit: number,
  ): Promise<ProgramVersionRecord[]> {
    return [...this.versionsById.values()]
      .filter((v) => v.organizationId === organizationId && v.programId === programId)
      .sort((a, b) => b.versionNumber - a.versionNumber)
      .slice(0, limit)
      .map((v) => ({ ...v, scopeSnapshot: v.scopeSnapshot.map((item) => ({ ...item })) }));
  }

  async findProgramVersion(
    organizationId: string,
    programId: string,
    versionNumber: number,
  ): Promise<ProgramVersionRecord | null> {
    for (const version of this.versionsById.values()) {
      if (
        version.organizationId === organizationId &&
        version.programId === programId &&
        version.versionNumber === versionNumber
      ) {
        return { ...version, scopeSnapshot: version.scopeSnapshot.map((item) => ({ ...item })) };
      }
    }
    return null;
  }

  async countProgramVersions(organizationId: string, programId: string): Promise<number> {
    let count = 0;
    for (const version of this.versionsById.values()) {
      if (version.organizationId === organizationId && version.programId === programId) {
        count += 1;
      }
    }
    return count;
  }

  async findProgramById(programId: string): Promise<ProgramRecord | null> {
    const program = this.programsById.get(programId);
    return program ? { ...program } : null;
  }

  async listProgramsByStatus(
    status: ProgramStatusDto | undefined,
    limit: number,
  ): Promise<ProgramRecord[]> {
    return [...this.programsById.values()]
      .filter((p) => (!status ? true : p.status === status))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, limit)
      .map((p) => ({ ...p }));
  }

  async transitionProgramStatus(input: {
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
    const program = this.programsById.get(input.programId);
    if (!program || program.organizationId !== input.organizationId) {
      return null;
    }
    if (program.status !== input.expectedFromStatus) {
      throw new ProgramStatusConflictError();
    }
    program.status = input.nextStatus;
    if (input.reviewDecisionReason !== undefined) {
      program.reviewDecisionReason = input.reviewDecisionReason;
    }
    if (input.publishedAt !== undefined) {
      program.publishedAt = input.publishedAt;
    }
    if (input.pausedAt !== undefined) {
      program.pausedAt = input.pausedAt;
    }
    if (input.closedAt !== undefined) {
      program.closedAt = input.closedAt;
    }
    program.updatedAt = input.now;
    return { ...program };
  }
}
