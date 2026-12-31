import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AddProgramAssetRequest,
  AdminAssetVerificationDecisionDto,
  AdminProgramReviewDecisionDto,
  AssetVerificationAttemptDto,
  AssetVerificationResultResponse,
  AssetVerificationStatusDto,
  CreateProgramDraftRequest,
  CreateProgramVersionRequest,
  OrganizationVerificationStatusDto,
  OrgRoleDto,
  ProgramAssetDto,
  ProgramDto,
  ProgramPublishReadinessDto,
  ProgramStatusDto,
  ProgramVersionDto,
  StartAssetVerificationRequest,
  UpdateProgramDraftRequest,
} from '@sentinel/contracts';
import {
  buildAssetVerificationToken,
  buildDnsTxtRecordHost,
  buildHttpVerificationUrl,
  canTransitionProgramStatus,
  containsUnsafeControlChars,
  evaluateProgramPublishReadiness,
  isAllowedVerificationMethod,
  isDomainBackedAssetType,
  isValidAssetIdentifier,
  isValidProgramSlug,
  normalizeAssetIdentifier,
  normalizeProgramSlug,
  nowUtcIso,
} from '@sentinel/domain';
import { randomBytes } from 'node:crypto';
import { AUDIT_WRITER_PORT, AuditWriterPort } from '../../audit/ports/audit.port';
import { AuthContext } from '../../identity-access/auth-context';
import {
  TENANCY_ACCESS_PORT,
  TenancyAccessPort,
} from '../../organizations-tenancy/ports/tenancy-access.port';
import { AssetVerificationAdminPort } from '../ports/asset-verification-admin.port';
import {
  ASSET_VERIFICATION_PROBER_PORT,
  AssetVerificationProberPort,
} from '../ports/asset-verification-prober.port';
import { ProgramReviewAdminPort } from '../ports/program-review-admin.port';
import {
  AssetVerificationRecord,
  ConcurrentVersionConflictError,
  DuplicateProgramAssetError,
  DuplicateProgramSlugError,
  PROGRAM_REPOSITORY,
  ProgramAssetRecord,
  ProgramRecord,
  ProgramRepository,
  ProgramStatusConflictError,
  ProgramVersionRecord,
} from '../repositories/program.repository';

export const MAX_ASSETS_PER_PROGRAM = 100;
export const MAX_VERSIONS_PER_PROGRAM = 100;

function toProgramDto(record: ProgramRecord): ProgramDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    name: record.name,
    slug: record.slug,
    summary: record.summary,
    visibility: record.visibility,
    status: record.status,
    activeVersionId: record.activeVersionId,
    activeVersionNumber: record.activeVersionNumber,
    publishedAt: record.publishedAt ? nowUtcIso(record.publishedAt) : null,
    pausedAt: record.pausedAt ? nowUtcIso(record.pausedAt) : null,
    closedAt: record.closedAt ? nowUtcIso(record.closedAt) : null,
    reviewDecisionReason: record.reviewDecisionReason,
    createdByUserId: record.createdByUserId,
    createdAt: nowUtcIso(record.createdAt),
    updatedAt: nowUtcIso(record.updatedAt),
  };
}

function toProgramVersionDto(record: ProgramVersionRecord): ProgramVersionDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    programId: record.programId,
    versionNumber: record.versionNumber,
    scopeSummary: record.scopeSummary,
    exclusions: record.exclusions,
    rules: record.rules,
    safeHarborText: record.safeHarborText,
    rewardPolicy: record.rewardPolicy,
    scopeSnapshot: record.scopeSnapshot.map((item) => ({ ...item })),
    createdByUserId: record.createdByUserId,
    createdAt: nowUtcIso(record.createdAt),
  };
}

function toAssetDto(record: ProgramAssetRecord): ProgramAssetDto {
  const domainBacked = isDomainBackedAssetType(record.assetType);
  return {
    id: record.id,
    organizationId: record.organizationId,
    programId: record.programId,
    assetType: record.assetType,
    identifier: record.identifier,
    inScope: record.inScope,
    notes: record.notes,
    verificationStatus: record.verificationStatus,
    verificationMethod: record.verificationMethod,
    verificationToken: record.verificationToken,
    dnsTxtHost: domainBacked ? buildDnsTxtRecordHost(record.identifier) : null,
    httpVerificationUrl: domainBacked ? buildHttpVerificationUrl(record.identifier) : null,
    verificationProofNote: record.verificationProofNote,
    verifiedAt: record.verifiedAt ? nowUtcIso(record.verifiedAt) : null,
    verificationDecisionReason: record.verificationDecisionReason,
    lastCheckedAt: record.lastCheckedAt ? nowUtcIso(record.lastCheckedAt) : null,
    createdAt: nowUtcIso(record.createdAt),
    updatedAt: nowUtcIso(record.updatedAt),
  };
}

function toAttemptDto(record: AssetVerificationRecord): AssetVerificationAttemptDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    assetId: record.assetId,
    method: record.method,
    status: record.status,
    detail: record.detail,
    checkedByUserId: record.checkedByUserId,
    createdAt: nowUtcIso(record.createdAt),
  };
}

@Injectable()
export class ProgramsService implements AssetVerificationAdminPort, ProgramReviewAdminPort {
  constructor(
    @Inject(PROGRAM_REPOSITORY) private readonly programRepository: ProgramRepository,
    @Inject(TENANCY_ACCESS_PORT) private readonly tenancyAccess: TenancyAccessPort,
    @Inject(ASSET_VERIFICATION_PROBER_PORT) private readonly prober: AssetVerificationProberPort,
    @Inject(AUDIT_WRITER_PORT) private readonly auditWriter: AuditWriterPort,
  ) {}

  async createDraft(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    input: CreateProgramDraftRequest,
  ): Promise<ProgramDto> {
    const name = input.name.trim();
    const slug = normalizeProgramSlug(input.slug);
    const summary = (input.summary ?? '').trim();
    const visibility = input.visibility ?? 'PRIVATE';

    if (name.length < 3 || name.length > 120 || containsUnsafeControlChars(name, false)) {
      throw new BadRequestException('Program name must be 3–120 valid characters.');
    }
    if (!isValidProgramSlug(slug)) {
      throw new BadRequestException(
        'Program slug must be 3–63 lowercase letters, numbers, or single hyphens.',
      );
    }
    if (summary.length > 500 || containsUnsafeControlChars(summary, true)) {
      throw new BadRequestException('Program summary must be 500 valid characters or fewer.');
    }

    let created: ProgramRecord;
    try {
      created = await this.programRepository.createProgram({
        organizationId,
        name,
        slug,
        summary,
        visibility,
        createdByUserId: auth.user.id,
      });
    } catch (error: unknown) {
      if (error instanceof DuplicateProgramSlugError) {
        throw new ConflictException('Program slug is already in use.');
      }
      throw error;
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: 'program.draft.created',
      targetType: 'program',
      targetId: created.id,
      metadata: { slug: created.slug, visibility: created.visibility },
    });

    return toProgramDto(created);
  }

  async listPrograms(organizationId: string, limitRaw?: number): Promise<ProgramDto[]> {
    const limit =
      limitRaw !== undefined && Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(100, Math.floor(limitRaw))
        : 50;
    const rows = await this.programRepository.listProgramsByOrganization(organizationId, limit);
    return rows.map(toProgramDto);
  }

  async getProgram(organizationId: string, programId: string): Promise<ProgramDto> {
    const program = await this.programRepository.findProgramInOrganization(
      organizationId,
      programId,
    );
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    return toProgramDto(program);
  }

  async updateDraft(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    programId: string,
    input: UpdateProgramDraftRequest,
  ): Promise<ProgramDto> {
    const existing = await this.programRepository.findProgramInOrganization(
      organizationId,
      programId,
    );
    if (!existing) {
      throw new NotFoundException('Program not found.');
    }
    if (existing.status !== 'DRAFT') {
      throw new BadRequestException('Only draft programs can be edited on this endpoint.');
    }

    const nextName = input.name !== undefined ? input.name.trim() : undefined;
    const nextSummary = input.summary !== undefined ? input.summary.trim() : undefined;
    if (nextName === undefined && nextSummary === undefined && input.visibility === undefined) {
      throw new BadRequestException('Provide at least one field to update.');
    }
    if (
      nextName !== undefined &&
      (nextName.length < 3 || nextName.length > 120 || containsUnsafeControlChars(nextName, false))
    ) {
      throw new BadRequestException('Program name must be 3–120 valid characters.');
    }
    if (
      nextSummary !== undefined &&
      (nextSummary.length > 500 || containsUnsafeControlChars(nextSummary, true))
    ) {
      throw new BadRequestException('Program summary must be 500 valid characters or fewer.');
    }

    const updated = await this.programRepository.updateProgramDraft({
      organizationId,
      programId,
      name: nextName,
      summary: nextSummary,
      visibility: input.visibility,
      now: new Date(),
    });
    if (!updated) {
      throw new NotFoundException('Program not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: 'program.draft.updated',
      targetType: 'program',
      targetId: programId,
      metadata: {
        updatedFields: [
          ...(nextName !== undefined ? ['name'] : []),
          ...(nextSummary !== undefined ? ['summary'] : []),
          ...(input.visibility !== undefined ? ['visibility'] : []),
        ],
      },
    });

    return toProgramDto(updated);
  }

  async addAsset(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    programId: string,
    input: AddProgramAssetRequest,
  ): Promise<ProgramAssetDto> {
    const [program, existingAssets] = await Promise.all([
      this.programRepository.findProgramInOrganization(organizationId, programId),
      this.programRepository.listProgramAssets(organizationId, programId),
    ]);
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    if (program.status !== 'DRAFT') {
      throw new BadRequestException('Assets can only be added while the program is in DRAFT.');
    }
    if (existingAssets.length >= MAX_ASSETS_PER_PROGRAM) {
      throw new BadRequestException(
        `Program has reached the maximum allowed number of assets (${MAX_ASSETS_PER_PROGRAM}).`,
      );
    }

    const identifier = normalizeAssetIdentifier(input.assetType, input.identifier);
    if (!isValidAssetIdentifier(input.assetType, identifier)) {
      throw new BadRequestException('Invalid asset identifier for the selected asset type.');
    }

    const notes = (input.notes ?? '').trim();
    if (notes.length > 500 || containsUnsafeControlChars(notes, true)) {
      throw new BadRequestException('Asset notes must be 500 valid characters or fewer.');
    }

    const verificationToken = buildAssetVerificationToken(randomBytes(16).toString('hex'));

    let created: ProgramAssetRecord;
    try {
      created = await this.programRepository.addProgramAsset({
        organizationId,
        programId,
        assetType: input.assetType,
        identifier,
        inScope: input.inScope ?? true,
        notes,
        verificationToken,
      });
    } catch (error: unknown) {
      if (error instanceof DuplicateProgramAssetError) {
        throw new ConflictException('This asset already exists in the program.');
      }
      throw error;
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: 'program.asset.added',
      targetType: 'program_asset',
      targetId: created.id,
      metadata: {
        programId,
        assetType: created.assetType,
        identifier: created.identifier,
        inScope: created.inScope,
      },
    });

    return toAssetDto(created);
  }

  async listAssets(organizationId: string, programId: string): Promise<ProgramAssetDto[]> {
    const [program, assets] = await Promise.all([
      this.programRepository.findProgramInOrganization(organizationId, programId),
      this.programRepository.listProgramAssets(organizationId, programId),
    ]);
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    return assets.map(toAssetDto);
  }

  async verifyAsset(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    programId: string,
    assetId: string,
    input: StartAssetVerificationRequest,
  ): Promise<AssetVerificationResultResponse> {
    const [program, asset] = await Promise.all([
      this.programRepository.findProgramInOrganization(organizationId, programId),
      this.programRepository.findAssetInOrganization(organizationId, programId, assetId),
    ]);
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    if (program.status === 'CLOSED') {
      throw new BadRequestException('Cannot verify assets on a closed program.');
    }
    if (!asset) {
      throw new NotFoundException('Program asset not found.');
    }

    if (!isAllowedVerificationMethod(asset.assetType, input.method)) {
      throw new BadRequestException(
        `Verification method ${input.method} is not allowed for ${asset.assetType} assets. Use MANUAL_REVIEW.`,
      );
    }

    let status: AssetVerificationStatusDto;
    let detail: string;
    let proofNote: string | null | undefined;

    if (input.method === 'MANUAL_REVIEW') {
      if (asset.verificationStatus === 'VERIFIED') {
        throw new BadRequestException('Asset is already verified.');
      }
      const cleanedProof = (input.proofNote ?? '').trim();
      if (
        cleanedProof.length < 10 ||
        cleanedProof.length > 500 ||
        containsUnsafeControlChars(cleanedProof, true)
      ) {
        throw new BadRequestException(
          'Manual review requires a proof note of 10–500 valid characters.',
        );
      }
      status = 'PENDING_MANUAL_REVIEW';
      detail = 'Submitted for Platform Operations manual ownership review.';
      proofNote = cleanedProof;
    } else if (input.method === 'DNS_TXT') {
      const result = await this.prober.checkDnsTxt(asset.identifier, asset.verificationToken);
      status = result.verified ? 'VERIFIED' : 'FAILED';
      detail = result.detail;
    } else {
      const result = await this.prober.checkHttpFile(asset.identifier, asset.verificationToken);
      status = result.verified ? 'VERIFIED' : 'FAILED';
      detail = result.detail;
    }

    const saved = await this.programRepository.recordVerificationResult({
      organizationId,
      assetId: asset.id,
      method: input.method,
      status,
      challengeToken: asset.verificationToken,
      detail,
      checkedByUserId: auth.user.id,
      proofNote,
      now: new Date(),
    });
    if (!saved) {
      throw new NotFoundException('Program asset not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action:
        input.method === 'MANUAL_REVIEW'
          ? 'program.asset.manual_review_requested'
          : 'program.asset.verification_checked',
      targetType: 'program_asset',
      targetId: asset.id,
      metadata: {
        programId,
        method: input.method,
        status: saved.asset.verificationStatus,
      },
    });

    return {
      asset: toAssetDto(saved.asset),
      attempt: toAttemptDto(saved.attempt),
    };
  }

  async getPublishReadiness(
    organizationId: string,
    programId: string,
    organizationVerificationStatus?: OrganizationVerificationStatusDto,
  ): Promise<ProgramPublishReadinessDto> {
    const [program, assets, organization] = await Promise.all([
      this.programRepository.findProgramInOrganization(organizationId, programId),
      this.programRepository.listProgramAssets(organizationId, programId),
      organizationVerificationStatus
        ? Promise.resolve(null)
        : this.tenancyAccess.getOrganizationSummary(organizationId),
    ]);
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    const evaluation = evaluateProgramPublishReadiness({
      organizationVerificationStatus:
        organizationVerificationStatus ??
        organization?.verificationStatus ??
        'PENDING_VERIFICATION',
      assets: assets.map((asset) => ({
        id: asset.id,
        inScope: asset.inScope,
        verificationStatus: asset.verificationStatus,
      })),
    });

    return {
      programId,
      ...evaluation,
    };
  }

  async assertPublishPreflight(
    organizationId: string,
    programId: string,
    organizationVerificationStatus?: OrganizationVerificationStatusDto,
  ): Promise<ProgramPublishReadinessDto> {
    const readiness = await this.getPublishReadiness(
      organizationId,
      programId,
      organizationVerificationStatus,
    );
    if (!readiness.publishable) {
      throw new BadRequestException(readiness.reasons.join(' '));
    }
    return readiness;
  }

  async listAssetsForAdmin(
    status?: AssetVerificationStatusDto,
    limit = 50,
  ): Promise<ProgramAssetDto[]> {
    const rows = await this.programRepository.listAssetsByStatus(status, limit);
    return rows.map(toAssetDto);
  }

  async applyAdminAssetDecision(input: {
    assetId: string;
    decision: AdminAssetVerificationDecisionDto;
    reviewerUserId: string;
    reason: string;
  }): Promise<{
    previousStatus: AssetVerificationStatusDto;
    asset: ProgramAssetDto;
  } | null> {
    const result = await this.programRepository.applyAdminAssetDecision({
      assetId: input.assetId,
      decision: input.decision,
      reviewerUserId: input.reviewerUserId,
      reason: input.reason,
      now: new Date(),
    });
    if (!result) {
      return null;
    }
    return {
      previousStatus: result.previousStatus,
      asset: toAssetDto(result.asset),
    };
  }

  private assertValidVersionText(label: string, value: string): string {
    const trimmed = value.trim();
    if (trimmed.length < 10 || trimmed.length > 4000) {
      throw new BadRequestException(`${label} must be 10–4000 characters.`);
    }
    if (containsUnsafeControlChars(trimmed, true)) {
      throw new BadRequestException(`${label} contains invalid control characters.`);
    }
    return trimmed;
  }

  private async assertFullPublishReadiness(
    organizationId: string,
    programId: string,
  ): Promise<void> {
    const [organization, assets, versionCount] = await Promise.all([
      this.tenancyAccess.getOrganizationSummary(organizationId),
      this.programRepository.listProgramAssets(organizationId, programId),
      this.programRepository.countProgramVersions(organizationId, programId),
    ]);
    const evaluation = evaluateProgramPublishReadiness({
      organizationVerificationStatus: organization?.verificationStatus ?? 'PENDING_VERIFICATION',
      assets: assets.map((asset) => ({
        id: asset.id,
        inScope: asset.inScope,
        verificationStatus: asset.verificationStatus,
      })),
      versionCount,
    });
    if (!evaluation.publishable) {
      throw new BadRequestException(evaluation.reasons.join(' '));
    }
  }

  async createVersion(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    programId: string,
    input: CreateProgramVersionRequest,
  ): Promise<ProgramVersionDto> {
    const program = await this.programRepository.findProgramInOrganization(
      organizationId,
      programId,
    );
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    if (program.status === 'CLOSED' || program.status === 'IN_REVIEW') {
      throw new BadRequestException(
        `Cannot create a new scope/rules version while program is ${program.status}.`,
      );
    }

    const existingVersionCount = await this.programRepository.countProgramVersions(
      organizationId,
      programId,
    );
    if (existingVersionCount >= MAX_VERSIONS_PER_PROGRAM) {
      throw new BadRequestException(
        `Program has reached the maximum allowed number of versions (${MAX_VERSIONS_PER_PROGRAM}).`,
      );
    }

    if (program.status === 'PUBLISHED') {
      await this.assertFullPublishReadiness(organizationId, programId);
    }

    const scopeSummary = this.assertValidVersionText('Scope summary', input.scopeSummary);
    const exclusions = this.assertValidVersionText('Exclusions', input.exclusions);
    const rules = this.assertValidVersionText('Rules', input.rules);
    const safeHarborText = this.assertValidVersionText('Safe harbor text', input.safeHarborText);
    const rewardPolicy = this.assertValidVersionText('Reward policy', input.rewardPolicy);

    const assets = await this.programRepository.listProgramAssets(organizationId, programId);
    const scopeSnapshot = assets.map((asset) => ({
      assetId: asset.id,
      assetType: asset.assetType,
      identifier: asset.identifier,
      inScope: asset.inScope,
      notes: asset.notes,
    }));

    let created: ProgramVersionRecord | null;
    try {
      created = await this.programRepository.createProgramVersion({
        organizationId,
        programId,
        scopeSummary,
        exclusions,
        rules,
        safeHarborText,
        rewardPolicy,
        scopeSnapshot,
        createdByUserId: auth.user.id,
        now: new Date(),
      });
    } catch (error: unknown) {
      if (error instanceof ConcurrentVersionConflictError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
    if (!created) {
      throw new NotFoundException('Program not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: 'program.version.created',
      targetType: 'program_version',
      targetId: created.id,
      metadata: {
        programId,
        versionNumber: created.versionNumber,
        snapshotAssetCount: created.scopeSnapshot.length,
      },
    });

    return toProgramVersionDto(created);
  }

  async listVersions(
    organizationId: string,
    programId: string,
    limitRaw?: number,
  ): Promise<ProgramVersionDto[]> {
    const limit =
      limitRaw !== undefined && Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(100, Math.floor(limitRaw))
        : 50;
    const [program, rows] = await Promise.all([
      this.programRepository.findProgramInOrganization(organizationId, programId),
      this.programRepository.listProgramVersions(organizationId, programId, limit),
    ]);
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    return rows.map(toProgramVersionDto);
  }

  async getVersion(
    organizationId: string,
    programId: string,
    versionNumber: number,
  ): Promise<ProgramVersionDto> {
    if (!Number.isInteger(versionNumber) || versionNumber < 1) {
      throw new BadRequestException('Invalid version number.');
    }
    const version = await this.programRepository.findProgramVersion(
      organizationId,
      programId,
      versionNumber,
    );
    if (!version) {
      throw new NotFoundException('Program version not found.');
    }
    return toProgramVersionDto(version);
  }

  async submitForReview(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    programId: string,
  ): Promise<ProgramDto> {
    const program = await this.programRepository.findProgramInOrganization(
      organizationId,
      programId,
    );
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    const check = canTransitionProgramStatus({
      from: program.status,
      to: 'IN_REVIEW',
      visibility: program.visibility,
      actor: 'org',
    });
    if (!check.allowed) {
      throw new BadRequestException(check.reason ?? 'Transition not allowed.');
    }

    await this.assertFullPublishReadiness(organizationId, programId);

    let updated: ProgramRecord | null;
    try {
      updated = await this.programRepository.transitionProgramStatus({
        organizationId,
        programId,
        expectedFromStatus: program.status,
        nextStatus: 'IN_REVIEW',
        now: new Date(),
      });
    } catch (error: unknown) {
      if (error instanceof ProgramStatusConflictError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
    if (!updated) {
      throw new NotFoundException('Program not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: 'program.submitted_for_review',
      targetType: 'program',
      targetId: programId,
      metadata: {
        previousStatus: program.status,
        activeVersionNumber: updated.activeVersionNumber,
      },
    });

    return toProgramDto(updated);
  }

  async publishProgram(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    programId: string,
  ): Promise<ProgramDto> {
    const program = await this.programRepository.findProgramInOrganization(
      organizationId,
      programId,
    );
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    const check = canTransitionProgramStatus({
      from: program.status,
      to: 'PUBLISHED',
      visibility: program.visibility,
      actor: 'org',
    });
    if (!check.allowed) {
      throw new BadRequestException(check.reason ?? 'Transition not allowed.');
    }

    await this.assertFullPublishReadiness(organizationId, programId);

    const now = new Date();
    const isResume = program.status === 'PAUSED';
    let updated: ProgramRecord | null;
    try {
      updated = await this.programRepository.transitionProgramStatus({
        organizationId,
        programId,
        expectedFromStatus: program.status,
        nextStatus: 'PUBLISHED',
        publishedAt: program.publishedAt ?? now,
        pausedAt: null,
        now,
      });
    } catch (error: unknown) {
      if (error instanceof ProgramStatusConflictError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
    if (!updated) {
      throw new NotFoundException('Program not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: isResume ? 'program.resumed' : 'program.published',
      targetType: 'program',
      targetId: programId,
      metadata: {
        previousStatus: program.status,
        activeVersionNumber: updated.activeVersionNumber,
      },
    });

    return toProgramDto(updated);
  }

  async pauseProgram(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    programId: string,
  ): Promise<ProgramDto> {
    const program = await this.programRepository.findProgramInOrganization(
      organizationId,
      programId,
    );
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    const check = canTransitionProgramStatus({
      from: program.status,
      to: 'PAUSED',
      visibility: program.visibility,
      actor: 'org',
    });
    if (!check.allowed) {
      throw new BadRequestException(check.reason ?? 'Transition not allowed.');
    }

    const now = new Date();
    let updated: ProgramRecord | null;
    try {
      updated = await this.programRepository.transitionProgramStatus({
        organizationId,
        programId,
        expectedFromStatus: program.status,
        nextStatus: 'PAUSED',
        pausedAt: now,
        now,
      });
    } catch (error: unknown) {
      if (error instanceof ProgramStatusConflictError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
    if (!updated) {
      throw new NotFoundException('Program not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: 'program.paused',
      targetType: 'program',
      targetId: programId,
      metadata: { previousStatus: program.status },
    });

    return toProgramDto(updated);
  }

  async closeProgram(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    programId: string,
  ): Promise<ProgramDto> {
    const program = await this.programRepository.findProgramInOrganization(
      organizationId,
      programId,
    );
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    const check = canTransitionProgramStatus({
      from: program.status,
      to: 'CLOSED',
      visibility: program.visibility,
      actor: 'org',
    });
    if (!check.allowed) {
      throw new BadRequestException(check.reason ?? 'Transition not allowed.');
    }

    const now = new Date();
    let updated: ProgramRecord | null;
    try {
      updated = await this.programRepository.transitionProgramStatus({
        organizationId,
        programId,
        expectedFromStatus: program.status,
        nextStatus: 'CLOSED',
        closedAt: now,
        now,
      });
    } catch (error: unknown) {
      if (error instanceof ProgramStatusConflictError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
    if (!updated) {
      throw new NotFoundException('Program not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: 'program.closed',
      targetType: 'program',
      targetId: programId,
      metadata: { previousStatus: program.status },
    });

    return toProgramDto(updated);
  }

  async listProgramsForAdmin(
    status?: ProgramStatusDto,
    limit = 50,
  ): Promise<ProgramDto[]> {
    const rows = await this.programRepository.listProgramsByStatus(status, limit);
    return rows.map(toProgramDto);
  }

  async applyAdminProgramReview(input: {
    programId: string;
    decision: AdminProgramReviewDecisionDto;
    reviewerUserId: string;
    reason: string;
  }): Promise<{
    previousStatus: ProgramStatusDto;
    program: ProgramDto;
  } | null> {
    const program = await this.programRepository.findProgramById(input.programId);
    if (!program) {
      return null;
    }

    const targetStatus: ProgramStatusDto =
      input.decision === 'APPROVE_PUBLISH' ? 'PUBLISHED' : 'DRAFT';
    const check = canTransitionProgramStatus({
      from: program.status,
      to: targetStatus,
      visibility: program.visibility,
      actor: 'platform_operations',
    });
    if (!check.allowed) {
      throw new BadRequestException(check.reason ?? 'Program is not eligible for review decision.');
    }

    if (input.decision === 'APPROVE_PUBLISH') {
      await this.assertFullPublishReadiness(program.organizationId, program.id);
    }

    const now = new Date();
    let updated: ProgramRecord | null;
    try {
      updated = await this.programRepository.transitionProgramStatus({
        organizationId: program.organizationId,
        programId: program.id,
        expectedFromStatus: program.status,
        nextStatus: targetStatus,
        reviewDecisionReason: input.reason,
        ...(targetStatus === 'PUBLISHED'
          ? { publishedAt: program.publishedAt ?? now, pausedAt: null }
          : {}),
        now,
      });
    } catch (error: unknown) {
      if (error instanceof ProgramStatusConflictError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
    if (!updated) {
      return null;
    }

    return {
      previousStatus: program.status,
      program: toProgramDto(updated),
    };
  }
}
