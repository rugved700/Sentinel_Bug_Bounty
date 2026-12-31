import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AuditEventListResponse,
  MembershipStatusDto,
  OrganizationDto,
  OrganizationMemberDto,
  OrganizationSummaryDto,
  OrganizationVerificationStatusDto,
  OrgRoleDto,
} from '@sentinel/contracts';
import {
  containsUnsafeControlChars,
  isValidDomainName,
  isValidEmailFormat,
  isValidOrgSlug,
  normalizeDomainName,
  normalizeEmail,
  normalizeOrgSlug,
  nowUtcIso,
} from '@sentinel/domain';
import {
  AUDIT_READER_PORT,
  AUDIT_WRITER_PORT,
  AuditReaderPort,
  AuditWriterPort,
} from '../../audit/ports/audit.port';
import { toAuditEventDto } from '../../audit/application/audit.service';
import { AuthContext } from '../../identity-access/auth-context';
import { USER_LOOKUP_PORT, UserLookupPort } from '../../identity-access/ports/user-lookup.port';
import { OrganizationVerificationPort } from '../ports/organization-verification.port';
import { TenancyAccessPort, TenantMembershipContext } from '../ports/tenancy-access.port';
import {
  DuplicateSlugError,
  LastOwnerAdminError,
  ORGANIZATION_REPOSITORY,
  OrganizationMembershipRecord,
  OrganizationRecord,
  OrganizationRepository,
} from '../repositories/organization.repository';

function toOrganizationDto(record: OrganizationRecord): OrganizationDto {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    domain: record.domain,
    verificationStatus: record.verificationStatus,
    verificationContactEmail: record.verificationContactEmail,
    verificationProofNote: record.verificationProofNote,
    verifiedAt: record.verifiedAt ? nowUtcIso(record.verifiedAt) : null,
    verificationDecisionReason: record.verificationDecisionReason,
    createdAt: nowUtcIso(record.createdAt),
    updatedAt: nowUtcIso(record.updatedAt),
  };
}

@Injectable()
export class OrganizationsService implements TenancyAccessPort, OrganizationVerificationPort {
  constructor(
    @Inject(ORGANIZATION_REPOSITORY) private readonly orgRepository: OrganizationRepository,
    @Inject(USER_LOOKUP_PORT) private readonly userLookup: UserLookupPort,
    @Inject(AUDIT_WRITER_PORT) private readonly auditWriter: AuditWriterPort,
    @Inject(AUDIT_READER_PORT) private readonly auditReader: AuditReaderPort,
  ) {}

  async getActiveMembership(
    organizationId: string,
    userId: string,
  ): Promise<TenantMembershipContext | null> {
    const result = await this.orgRepository.findMembershipWithOrganization(organizationId, userId);
    if (!result || result.membership.status !== 'ACTIVE') {
      return null;
    }
    return {
      organizationId,
      organization: result.organization,
      membership: result.membership,
    };
  }

  formatOrganization(record: OrganizationRecord): OrganizationDto {
    return toOrganizationDto(record);
  }

  getOrganizationSummary(organizationId: string): Promise<OrganizationRecord | null> {
    return this.orgRepository.findOrganizationById(organizationId);
  }

  async createOrganization(
    auth: AuthContext,
    input: { name: string; slug: string; domain: string },
  ): Promise<OrganizationSummaryDto> {
    const name = input.name.trim();
    const slug = normalizeOrgSlug(input.slug);
    const domain = normalizeDomainName(input.domain);

    if (name.length < 2 || name.length > 120) {
      throw new BadRequestException('Organization name must be 2–120 characters.');
    }
    if (!isValidOrgSlug(slug)) {
      throw new BadRequestException(
        'Organization slug must be 3–63 lowercase letters, numbers, or single hyphens.',
      );
    }
    if (!isValidDomainName(domain)) {
      throw new BadRequestException('Please provide a valid primary domain name.');
    }

    let created: {
      organization: OrganizationRecord;
      membership: OrganizationMembershipRecord;
    };
    try {
      created = await this.orgRepository.createOrganizationWithOwner({
        name,
        slug,
        domain,
        ownerUserId: auth.user.id,
      });
    } catch (error: unknown) {
      if (error instanceof DuplicateSlugError) {
        throw new ConflictException('Organization slug is already in use.');
      }
      throw error;
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole: 'owner_admin',
      organizationId: created.organization.id,
      action: 'organization.created',
      targetType: 'organization',
      targetId: created.organization.id,
      metadata: { slug: created.organization.slug, domain: created.organization.domain },
    });

    return {
      ...toOrganizationDto(created.organization),
      membershipRole: created.membership.role,
    };
  }

  async listMyOrganizations(userId: string): Promise<OrganizationSummaryDto[]> {
    const rows = await this.orgRepository.listOrganizationsForUser(userId);
    return rows.map(({ organization, membership }) => ({
      ...toOrganizationDto(organization),
      membershipRole: membership.role,
    }));
  }

  async getOrganization(organizationId: string): Promise<OrganizationDto> {
    const org = await this.orgRepository.findOrganizationById(organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found.');
    }
    return toOrganizationDto(org);
  }

  async updateOrganization(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    input: { name?: string; domain?: string },
  ): Promise<OrganizationDto> {
    const nextName = input.name !== undefined ? input.name.trim() : undefined;
    const nextDomain = input.domain !== undefined ? normalizeDomainName(input.domain) : undefined;

    if (nextName === undefined && nextDomain === undefined) {
      throw new BadRequestException('Provide at least one field to update.');
    }
    if (nextName !== undefined && (nextName.length < 2 || nextName.length > 120)) {
      throw new BadRequestException('Organization name must be 2–120 characters.');
    }
    if (nextDomain !== undefined && !isValidDomainName(nextDomain)) {
      throw new BadRequestException('Please provide a valid primary domain name.');
    }

    const updated = await this.orgRepository.updateOrganization({
      organizationId,
      name: nextName,
      domain: nextDomain,
      now: new Date(),
    });
    if (!updated) {
      throw new NotFoundException('Organization not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: 'organization.updated',
      targetType: 'organization',
      targetId: organizationId,
      metadata: {
        updatedFields: [
          ...(nextName !== undefined ? ['name'] : []),
          ...(nextDomain !== undefined ? ['domain'] : []),
        ],
      },
    });

    return toOrganizationDto(updated);
  }

  async listMembers(organizationId: string): Promise<OrganizationMemberDto[]> {
    const memberships = await this.orgRepository.listMemberships(organizationId);
    const users = await this.userLookup.findUsersByIds(memberships.map((m) => m.userId));

    return memberships.map((membership) => {
      const user = users.get(membership.userId);
      return {
        id: membership.id,
        organizationId: membership.organizationId,
        userId: membership.userId,
        email: user?.email ?? 'unknown',
        role: membership.role,
        status: membership.status,
        mfaEnabled: user?.mfaEnabled ?? false,
        createdAt: nowUtcIso(membership.createdAt),
        updatedAt: nowUtcIso(membership.updatedAt),
      };
    });
  }

  async addMember(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    input: { email: string; role: OrgRoleDto },
  ): Promise<OrganizationMemberDto> {
    const targetUser = await this.userLookup.findVerifiedUserByEmail(input.email);
    if (!targetUser) {
      throw new NotFoundException('Verified active user not found for that email address.');
    }

    let membership: OrganizationMembershipRecord;
    try {
      membership = await this.orgRepository.upsertMembership({
        organizationId,
        userId: targetUser.id,
        role: input.role,
        now: new Date(),
      });
    } catch (error: unknown) {
      if (error instanceof LastOwnerAdminError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: 'organization.member.added',
      targetType: 'organization_membership',
      targetId: membership.id,
      metadata: { targetUserId: targetUser.id, role: membership.role },
    });

    return {
      id: membership.id,
      organizationId: membership.organizationId,
      userId: membership.userId,
      email: targetUser.email,
      role: membership.role,
      status: membership.status,
      mfaEnabled: targetUser.mfaEnabled,
      createdAt: nowUtcIso(membership.createdAt),
      updatedAt: nowUtcIso(membership.updatedAt),
    };
  }

  async updateMember(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    membershipId: string,
    input: { role?: OrgRoleDto; status?: MembershipStatusDto },
  ): Promise<OrganizationMemberDto> {
    if (input.role === undefined && input.status === undefined) {
      throw new BadRequestException('Provide role or status to update.');
    }

    let updated: OrganizationMembershipRecord | null;
    try {
      updated = await this.orgRepository.updateMembershipSafely({
        organizationId,
        membershipId,
        role: input.role,
        status: input.status,
        now: new Date(),
      });
    } catch (error: unknown) {
      if (error instanceof LastOwnerAdminError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    if (!updated) {
      throw new NotFoundException('Organization membership not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: 'organization.member.updated',
      targetType: 'organization_membership',
      targetId: updated.id,
      metadata: { role: updated.role, status: updated.status },
    });

    const users = await this.userLookup.findUsersByIds([updated.userId]);
    const targetUser = users.get(updated.userId);
    return {
      id: updated.id,
      organizationId: updated.organizationId,
      userId: updated.userId,
      email: targetUser?.email ?? 'unknown',
      role: updated.role,
      status: updated.status,
      mfaEnabled: targetUser?.mfaEnabled ?? false,
      createdAt: nowUtcIso(updated.createdAt),
      updatedAt: nowUtcIso(updated.updatedAt),
    };
  }

  async listOrganizationAudit(
    organizationId: string,
    limit?: number,
  ): Promise<AuditEventListResponse> {
    const events = await this.auditReader.listByOrganization(organizationId, limit);
    return { items: events.map(toAuditEventDto) };
  }

  async submitVerificationRequest(
    auth: AuthContext,
    actorRole: OrgRoleDto,
    organizationId: string,
    input: { verificationContactEmail: string; verificationProofNote: string },
    existingOrg?: OrganizationRecord,
  ): Promise<OrganizationDto> {
    const org = existingOrg ?? (await this.orgRepository.findOrganizationById(organizationId));
    if (!org) {
      throw new NotFoundException('Organization not found.');
    }
    if (org.verificationStatus === 'VERIFIED') {
      throw new BadRequestException('Organization is already verified.');
    }

    const contactEmail = normalizeEmail(input.verificationContactEmail);
    if (!isValidEmailFormat(contactEmail)) {
      throw new BadRequestException('Please provide a valid verification contact email address.');
    }
    const proofNote = input.verificationProofNote.trim();
    if (proofNote.length < 10 || proofNote.length > 500) {
      throw new BadRequestException('Verification proof note must be 10–500 characters.');
    }
    if (containsUnsafeControlChars(proofNote, true)) {
      throw new BadRequestException('Verification proof note contains invalid control characters.');
    }

    const updated = await this.orgRepository.submitVerificationProof({
      organizationId,
      verificationContactEmail: contactEmail,
      verificationProofNote: proofNote,
      now: new Date(),
    });
    if (!updated) {
      throw new NotFoundException('Organization not found.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole,
      organizationId,
      action: 'organization.verification.requested',
      targetType: 'organization',
      targetId: organizationId,
      metadata: { verificationContactEmail: contactEmail },
    });

    return toOrganizationDto(updated);
  }

  async listOrganizationsForAdmin(
    status?: OrganizationVerificationStatusDto,
    limit = 50,
  ): Promise<OrganizationDto[]> {
    const rows = await this.orgRepository.listOrganizationsByStatus(status, limit);
    return rows.map(toOrganizationDto);
  }

  async applyVerificationDecision(input: {
    organizationId: string;
    status: OrganizationVerificationStatusDto;
    reviewerUserId: string;
    reason: string;
  }): Promise<{
    previousStatus: OrganizationVerificationStatusDto;
    organization: OrganizationDto;
  } | null> {
    const result = await this.orgRepository.applyVerificationDecision({
      organizationId: input.organizationId,
      status: input.status,
      reviewerUserId: input.reviewerUserId,
      reason: input.reason,
      now: new Date(),
    });
    if (!result) {
      return null;
    }
    return {
      previousStatus: result.previousStatus,
      organization: toOrganizationDto(result.organization),
    };
  }
}
