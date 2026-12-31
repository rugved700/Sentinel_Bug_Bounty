import {
  AdminAssetVerificationDecisionDto,
  AssetTypeDto,
  AssetVerificationMethodDto,
  AssetVerificationStatusDto,
  ProgramStatusDto,
  ProgramVisibilityDto,
  ScopeRuleItemDto,
} from '@sentinel/contracts';

export const PROGRAM_REPOSITORY = Symbol('PROGRAM_REPOSITORY');

export class DuplicateProgramSlugError extends Error {
  constructor() {
    super('Program slug is already in use.');
    this.name = 'DuplicateProgramSlugError';
  }
}

export class DuplicateProgramAssetError extends Error {
  constructor() {
    super('This asset already exists in the program.');
    this.name = 'DuplicateProgramAssetError';
  }
}

export class ConcurrentVersionConflictError extends Error {
  constructor() {
    super('Concurrent program version creation detected. Please retry.');
    this.name = 'ConcurrentVersionConflictError';
  }
}

export class ProgramStatusConflictError extends Error {
  constructor() {
    super('Program status changed concurrently. Please refresh and retry.');
    this.name = 'ProgramStatusConflictError';
  }
}

export interface ProgramRecord {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  summary: string;
  visibility: ProgramVisibilityDto;
  status: ProgramStatusDto;
  activeVersionId: string | null;
  activeVersionNumber: number | null;
  publishedAt: Date | null;
  pausedAt: Date | null;
  closedAt: Date | null;
  reviewDecisionReason: string | null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProgramVersionRecord {
  id: string;
  organizationId: string;
  programId: string;
  versionNumber: number;
  scopeSummary: string;
  exclusions: string;
  rules: string;
  safeHarborText: string;
  rewardPolicy: string;
  scopeSnapshot: ScopeRuleItemDto[];
  createdByUserId: string;
  createdAt: Date;
}

export interface ProgramAssetRecord {
  id: string;
  organizationId: string;
  programId: string;
  assetType: AssetTypeDto;
  identifier: string;
  inScope: boolean;
  notes: string;
  verificationStatus: AssetVerificationStatusDto;
  verificationMethod: AssetVerificationMethodDto | null;
  verificationToken: string;
  verificationProofNote: string | null;
  verifiedAt: Date | null;
  verifiedByUserId: string | null;
  verificationDecisionReason: string | null;
  lastCheckedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AssetVerificationRecord {
  id: string;
  organizationId: string;
  assetId: string;
  method: AssetVerificationMethodDto;
  status: AssetVerificationStatusDto;
  challengeToken: string;
  detail: string;
  checkedByUserId: string;
  createdAt: Date;
}

export interface ProgramRepository {
  createProgram(input: {
    organizationId: string;
    name: string;
    slug: string;
    summary: string;
    visibility: ProgramVisibilityDto;
    createdByUserId: string;
  }): Promise<ProgramRecord>;
  listProgramsByOrganization(organizationId: string, limit: number): Promise<ProgramRecord[]>;
  findProgramInOrganization(
    organizationId: string,
    programId: string,
  ): Promise<ProgramRecord | null>;
  updateProgramDraft(input: {
    organizationId: string;
    programId: string;
    name?: string;
    summary?: string;
    visibility?: ProgramVisibilityDto;
    now: Date;
  }): Promise<ProgramRecord | null>;
  addProgramAsset(input: {
    organizationId: string;
    programId: string;
    assetType: AssetTypeDto;
    identifier: string;
    inScope: boolean;
    notes: string;
    verificationToken: string;
  }): Promise<ProgramAssetRecord>;
  listProgramAssets(organizationId: string, programId: string): Promise<ProgramAssetRecord[]>;
  findAssetInOrganization(
    organizationId: string,
    programId: string,
    assetId: string,
  ): Promise<ProgramAssetRecord | null>;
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
  }): Promise<{ asset: ProgramAssetRecord; attempt: AssetVerificationRecord } | null>;
  listAssetsByStatus(
    status: AssetVerificationStatusDto | undefined,
    limit: number,
  ): Promise<ProgramAssetRecord[]>;
  applyAdminAssetDecision(input: {
    assetId: string;
    decision: AdminAssetVerificationDecisionDto;
    reviewerUserId: string;
    reason: string;
    now: Date;
  }): Promise<{
    previousStatus: AssetVerificationStatusDto;
    asset: ProgramAssetRecord;
  } | null>;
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
  }): Promise<ProgramVersionRecord | null>;
  listProgramVersions(
    organizationId: string,
    programId: string,
    limit: number,
  ): Promise<ProgramVersionRecord[]>;
  findProgramVersion(
    organizationId: string,
    programId: string,
    versionNumber: number,
  ): Promise<ProgramVersionRecord | null>;
  countProgramVersions(organizationId: string, programId: string): Promise<number>;
  findProgramById(programId: string): Promise<ProgramRecord | null>;
  listProgramsByStatus(status: ProgramStatusDto | undefined, limit: number): Promise<ProgramRecord[]>;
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
  }): Promise<ProgramRecord | null>;
}
