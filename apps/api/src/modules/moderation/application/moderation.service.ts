import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  AdminAssetListResponse,
  AdminAssetVerificationDecisionDto,
  AdminOrganizationListResponse,
  AdminProgramListResponse,
  AdminProgramReviewDecisionDto,
  AssetVerificationStatusDto,
  OrganizationDto,
  OrganizationVerificationStatusDto,
  ProgramAssetDto,
  ProgramDto,
  ProgramStatusDto,
} from '@sentinel/contracts';
import {
  isValidAdminAssetVerificationDecision,
  isValidAdminProgramReviewDecision,
  isValidAssetVerificationStatus,
  isValidProgramStatus,
  isValidVerificationDecision,
} from '@sentinel/domain';
import { AUDIT_WRITER_PORT, AuditWriterPort } from '../../audit/ports/audit.port';
import { AuthContext } from '../../identity-access/auth-context';
import {
  ORGANIZATION_VERIFICATION_PORT,
  OrganizationVerificationPort,
} from '../../organizations-tenancy/ports/organization-verification.port';
import {
  ASSET_VERIFICATION_ADMIN_PORT,
  AssetVerificationAdminPort,
} from '../../programs/ports/asset-verification-admin.port';
import {
  PROGRAM_REVIEW_ADMIN_PORT,
  ProgramReviewAdminPort,
} from '../../programs/ports/program-review-admin.port';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class ModerationService {
  constructor(
    @Inject(ORGANIZATION_VERIFICATION_PORT)
    private readonly organizationVerification: OrganizationVerificationPort,
    @Inject(ASSET_VERIFICATION_ADMIN_PORT)
    private readonly assetVerificationAdmin: AssetVerificationAdminPort,
    @Inject(PROGRAM_REVIEW_ADMIN_PORT)
    private readonly programReviewAdmin: ProgramReviewAdminPort,
    @Inject(AUDIT_WRITER_PORT) private readonly auditWriter: AuditWriterPort,
  ) {}

  async listOrganizations(
    auth: AuthContext,
    reason: string,
    statusRaw?: string,
    limitRaw?: number,
  ): Promise<AdminOrganizationListResponse> {
    let status: OrganizationVerificationStatusDto | undefined;
    if (statusRaw !== undefined && statusRaw.trim().length > 0) {
      const normalized = statusRaw.trim().toUpperCase();
      if (!isValidVerificationDecision(normalized)) {
        throw new BadRequestException('Invalid organization verification status filter.');
      }
      status = normalized;
    }

    const effectiveLimit =
      limitRaw !== undefined && Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(100, Math.floor(limitRaw))
        : 50;

    const items = await this.organizationVerification.listOrganizationsForAdmin(
      status,
      effectiveLimit,
    );

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole: 'platform_operations',
      action: 'admin.organizations.listed',
      targetType: 'organization',
      reason,
      metadata: {
        statusFilter: status ?? 'ALL',
        requestedLimit: effectiveLimit,
        resultCount: items.length,
      },
    });

    return { items };
  }

  async decideOrganizationVerification(
    auth: AuthContext,
    reason: string,
    organizationId: string,
    decision: OrganizationVerificationStatusDto,
  ): Promise<OrganizationDto> {
    if (!UUID_REGEX.test(organizationId)) {
      throw new BadRequestException('Invalid organization ID.');
    }
    if (!isValidVerificationDecision(decision)) {
      throw new BadRequestException('Invalid organization verification decision.');
    }

    const updated = await this.organizationVerification.applyVerificationDecision({
      organizationId,
      status: decision,
      reviewerUserId: auth.user.id,
      reason,
    });
    if (!updated) {
      throw new NotFoundException('Organization not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole: 'platform_operations',
      organizationId,
      action: 'admin.organization.verification_updated',
      targetType: 'organization',
      targetId: organizationId,
      reason,
      metadata: {
        previousStatus: updated.previousStatus,
        newStatus: decision,
      },
    });

    return updated.organization;
  }

  async listAssets(
    auth: AuthContext,
    reason: string,
    statusRaw?: string,
    limitRaw?: number,
  ): Promise<AdminAssetListResponse> {
    let status: AssetVerificationStatusDto | undefined;
    if (statusRaw !== undefined && statusRaw.trim().length > 0) {
      const normalized = statusRaw.trim().toUpperCase();
      if (!isValidAssetVerificationStatus(normalized)) {
        throw new BadRequestException('Invalid asset verification status filter.');
      }
      status = normalized;
    }

    const effectiveLimit =
      limitRaw !== undefined && Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(100, Math.floor(limitRaw))
        : 50;

    const items = await this.assetVerificationAdmin.listAssetsForAdmin(status, effectiveLimit);

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole: 'platform_operations',
      action: 'admin.assets.listed',
      targetType: 'program_asset',
      reason,
      metadata: {
        statusFilter: status ?? 'ALL',
        requestedLimit: effectiveLimit,
        resultCount: items.length,
      },
    });

    return { items };
  }

  async decideAssetVerification(
    auth: AuthContext,
    reason: string,
    assetId: string,
    decision: AdminAssetVerificationDecisionDto,
  ): Promise<ProgramAssetDto> {
    if (!UUID_REGEX.test(assetId)) {
      throw new BadRequestException('Invalid asset ID.');
    }
    if (!isValidAdminAssetVerificationDecision(decision)) {
      throw new BadRequestException('Invalid asset verification decision.');
    }

    const updated = await this.assetVerificationAdmin.applyAdminAssetDecision({
      assetId,
      decision,
      reviewerUserId: auth.user.id,
      reason,
    });
    if (!updated) {
      throw new NotFoundException('Program asset not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole: 'platform_operations',
      organizationId: updated.asset.organizationId,
      action: 'admin.asset.verification_updated',
      targetType: 'program_asset',
      targetId: assetId,
      reason,
      metadata: {
        programId: updated.asset.programId,
        previousStatus: updated.previousStatus,
        newStatus: decision,
      },
    });

    return updated.asset;
  }

  async listPrograms(
    auth: AuthContext,
    reason: string,
    statusRaw?: string,
    limitRaw?: number,
  ): Promise<AdminProgramListResponse> {
    let status: ProgramStatusDto | undefined;
    if (statusRaw !== undefined && statusRaw.trim().length > 0) {
      const normalized = statusRaw.trim().toUpperCase();
      if (!isValidProgramStatus(normalized)) {
        throw new BadRequestException('Invalid program status filter.');
      }
      status = normalized;
    }

    const effectiveLimit =
      limitRaw !== undefined && Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(100, Math.floor(limitRaw))
        : 50;

    const items = await this.programReviewAdmin.listProgramsForAdmin(status, effectiveLimit);

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole: 'platform_operations',
      action: 'admin.programs.listed',
      targetType: 'program',
      reason,
      metadata: {
        statusFilter: status ?? 'ALL',
        requestedLimit: effectiveLimit,
        resultCount: items.length,
      },
    });

    return { items };
  }

  async reviewProgram(
    auth: AuthContext,
    reason: string,
    programId: string,
    decision: AdminProgramReviewDecisionDto,
  ): Promise<ProgramDto> {
    if (!UUID_REGEX.test(programId)) {
      throw new BadRequestException('Invalid program ID.');
    }
    if (!isValidAdminProgramReviewDecision(decision)) {
      throw new BadRequestException('Invalid program review decision.');
    }

    const updated = await this.programReviewAdmin.applyAdminProgramReview({
      programId,
      decision,
      reviewerUserId: auth.user.id,
      reason,
    });
    if (!updated) {
      throw new NotFoundException('Program not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole: 'platform_operations',
      organizationId: updated.program.organizationId,
      action: 'admin.program.reviewed',
      targetType: 'program',
      targetId: programId,
      reason,
      metadata: {
        decision,
        previousStatus: updated.previousStatus,
        newStatus: updated.program.status,
      },
    });

    return updated.program;
  }
}
