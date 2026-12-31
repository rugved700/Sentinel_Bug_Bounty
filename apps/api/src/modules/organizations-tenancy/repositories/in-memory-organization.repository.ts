import { Injectable } from '@nestjs/common';
import {
  MembershipStatusDto,
  OrganizationVerificationStatusDto,
  OrgRoleDto,
} from '@sentinel/contracts';
import { randomUUID } from 'node:crypto';
import {
  DuplicateSlugError,
  LastOwnerAdminError,
  OrganizationMembershipRecord,
  OrganizationRecord,
  OrganizationRepository,
} from './organization.repository';

@Injectable()
export class InMemoryOrganizationRepository implements OrganizationRepository {
  private readonly orgsById = new Map<string, OrganizationRecord>();
  private readonly orgIdsBySlug = new Map<string, string>();
  private readonly membershipsById = new Map<string, OrganizationMembershipRecord>();

  async createOrganizationWithOwner(input: {
    name: string;
    slug: string;
    domain: string;
    ownerUserId: string;
  }): Promise<{ organization: OrganizationRecord; membership: OrganizationMembershipRecord }> {
    if (this.orgIdsBySlug.has(input.slug)) {
      throw new DuplicateSlugError();
    }
    const now = new Date();
    const organization: OrganizationRecord = {
      id: randomUUID(),
      name: input.name,
      slug: input.slug,
      domain: input.domain,
      verificationStatus: 'PENDING_VERIFICATION',
      verificationContactEmail: null,
      verificationProofNote: null,
      verifiedAt: null,
      verifiedByUserId: null,
      verificationDecisionReason: null,
      createdAt: now,
      updatedAt: now,
    };
    const membership: OrganizationMembershipRecord = {
      id: randomUUID(),
      organizationId: organization.id,
      userId: input.ownerUserId,
      role: 'owner_admin',
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };

    this.orgsById.set(organization.id, organization);
    this.orgIdsBySlug.set(organization.slug, organization.id);
    this.membershipsById.set(membership.id, membership);
    return { organization: { ...organization }, membership: { ...membership } };
  }

  async listOrganizationsForUser(
    userId: string,
  ): Promise<Array<{ organization: OrganizationRecord; membership: OrganizationMembershipRecord }>> {
    const results: Array<{
      organization: OrganizationRecord;
      membership: OrganizationMembershipRecord;
    }> = [];
    for (const membership of this.membershipsById.values()) {
      if (membership.userId === userId && membership.status === 'ACTIVE') {
        const organization = this.orgsById.get(membership.organizationId);
        if (organization) {
          results.push({
            organization: { ...organization },
            membership: { ...membership },
          });
        }
      }
    }
    return results;
  }

  async findOrganizationById(organizationId: string): Promise<OrganizationRecord | null> {
    const org = this.orgsById.get(organizationId);
    return org ? { ...org } : null;
  }

  async updateOrganization(input: {
    organizationId: string;
    name?: string;
    domain?: string;
    now: Date;
  }): Promise<OrganizationRecord | null> {
    const org = this.orgsById.get(input.organizationId);
    if (!org) {
      return null;
    }
    if (input.name !== undefined) {
      org.name = input.name;
    }
    if (input.domain !== undefined) {
      org.domain = input.domain;
    }
    org.updatedAt = input.now;
    return { ...org };
  }

  async submitVerificationProof(input: {
    organizationId: string;
    verificationContactEmail: string;
    verificationProofNote: string;
    now: Date;
  }): Promise<OrganizationRecord | null> {
    const org = this.orgsById.get(input.organizationId);
    if (!org) {
      return null;
    }
    org.verificationContactEmail = input.verificationContactEmail;
    org.verificationProofNote = input.verificationProofNote;
    org.updatedAt = input.now;
    return { ...org };
  }

  async listOrganizationsByStatus(
    status?: OrganizationVerificationStatusDto,
    limit = 50,
  ): Promise<OrganizationRecord[]> {
    const items: OrganizationRecord[] = [];
    for (const org of this.orgsById.values()) {
      if (!status || org.verificationStatus === status) {
        items.push({ ...org });
      }
    }
    return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
  }

  async applyVerificationDecision(input: {
    organizationId: string;
    status: OrganizationVerificationStatusDto;
    reviewerUserId: string;
    reason: string;
    now: Date;
  }): Promise<{
    previousStatus: OrganizationVerificationStatusDto;
    organization: OrganizationRecord;
  } | null> {
    const org = this.orgsById.get(input.organizationId);
    if (!org) {
      return null;
    }
    const previousStatus = org.verificationStatus;
    org.verificationStatus = input.status;
    org.verifiedAt = input.status === 'VERIFIED' ? input.now : null;
    org.verifiedByUserId = input.reviewerUserId;
    org.verificationDecisionReason = input.reason;
    org.updatedAt = input.now;
    return { previousStatus, organization: { ...org } };
  }

  async findMembership(
    organizationId: string,
    userId: string,
  ): Promise<OrganizationMembershipRecord | null> {
    for (const membership of this.membershipsById.values()) {
      if (membership.organizationId === organizationId && membership.userId === userId) {
        return { ...membership };
      }
    }
    return null;
  }

  async findMembershipWithOrganization(
    organizationId: string,
    userId: string,
  ): Promise<{ organization: OrganizationRecord; membership: OrganizationMembershipRecord } | null> {
    const organization = this.orgsById.get(organizationId);
    if (!organization) {
      return null;
    }
    for (const membership of this.membershipsById.values()) {
      if (membership.organizationId === organizationId && membership.userId === userId) {
        return { organization: { ...organization }, membership: { ...membership } };
      }
    }
    return null;
  }

  async findMembershipByIdInOrg(
    organizationId: string,
    membershipId: string,
  ): Promise<OrganizationMembershipRecord | null> {
    const membership = this.membershipsById.get(membershipId);
    if (!membership || membership.organizationId !== organizationId) {
      return null;
    }
    return { ...membership };
  }

  async listMemberships(organizationId: string): Promise<OrganizationMembershipRecord[]> {
    const results: OrganizationMembershipRecord[] = [];
    for (const membership of this.membershipsById.values()) {
      if (membership.organizationId === organizationId) {
        results.push({ ...membership });
      }
    }
    return results;
  }

  async upsertMembership(input: {
    organizationId: string;
    userId: string;
    role: OrgRoleDto;
    now: Date;
  }): Promise<OrganizationMembershipRecord> {
    for (const existing of this.membershipsById.values()) {
      if (existing.organizationId === input.organizationId && existing.userId === input.userId) {
        if (
          existing.status === 'ACTIVE' &&
          existing.role === 'owner_admin' &&
          input.role !== 'owner_admin'
        ) {
          let otherOwners = 0;
          for (const item of this.membershipsById.values()) {
            if (
              item.organizationId === input.organizationId &&
              item.role === 'owner_admin' &&
              item.status === 'ACTIVE' &&
              item.id !== existing.id
            ) {
              otherOwners += 1;
            }
          }
          if (otherOwners < 1) {
            throw new LastOwnerAdminError();
          }
        }
        existing.role = input.role;
        existing.status = 'ACTIVE';
        existing.updatedAt = input.now;
        return { ...existing };
      }
    }

    const membership: OrganizationMembershipRecord = {
      id: randomUUID(),
      organizationId: input.organizationId,
      userId: input.userId,
      role: input.role,
      status: 'ACTIVE',
      createdAt: input.now,
      updatedAt: input.now,
    };
    this.membershipsById.set(membership.id, membership);
    return { ...membership };
  }

  async updateMembershipSafely(input: {
    organizationId: string;
    membershipId: string;
    role?: OrgRoleDto;
    status?: MembershipStatusDto;
    now: Date;
  }): Promise<OrganizationMembershipRecord | null> {
    const target = this.membershipsById.get(input.membershipId);
    if (!target || target.organizationId !== input.organizationId) {
      return null;
    }

    const nextRole = input.role ?? target.role;
    const nextStatus = input.status ?? target.status;

    const removesOwnerAdmin =
      target.status === 'ACTIVE' &&
      target.role === 'owner_admin' &&
      (nextRole !== 'owner_admin' || nextStatus !== 'ACTIVE');

    if (removesOwnerAdmin) {
      let otherOwners = 0;
      for (const item of this.membershipsById.values()) {
        if (
          item.organizationId === input.organizationId &&
          item.role === 'owner_admin' &&
          item.status === 'ACTIVE' &&
          item.id !== target.id
        ) {
          otherOwners += 1;
        }
      }
      if (otherOwners < 1) {
        throw new LastOwnerAdminError();
      }
    }

    target.role = nextRole;
    target.status = nextStatus;
    target.updatedAt = input.now;
    return { ...target };
  }

  setOrganizationStatusForTest(
    organizationId: string,
    status: OrganizationVerificationStatusDto,
  ): void {
    const org = this.orgsById.get(organizationId);
    if (org) {
      org.verificationStatus = status;
    }
  }
}
