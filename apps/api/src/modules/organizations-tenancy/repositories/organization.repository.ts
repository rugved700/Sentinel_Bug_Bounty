import {
  MembershipStatusDto,
  OrganizationVerificationStatusDto,
  OrgRoleDto,
} from '@sentinel/contracts';

export const ORGANIZATION_REPOSITORY = Symbol('ORGANIZATION_REPOSITORY');

export class DuplicateSlugError extends Error {
  constructor() {
    super('Organization slug already exists');
    this.name = 'DuplicateSlugError';
  }
}

export class LastOwnerAdminError extends Error {
  constructor() {
    super('Organization must retain at least one active owner_admin.');
    this.name = 'LastOwnerAdminError';
  }
}

export interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  domain: string;
  verificationStatus: OrganizationVerificationStatusDto;
  verificationContactEmail: string | null;
  verificationProofNote: string | null;
  verifiedAt: Date | null;
  verifiedByUserId: string | null;
  verificationDecisionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganizationMembershipRecord {
  id: string;
  organizationId: string;
  userId: string;
  role: OrgRoleDto;
  status: MembershipStatusDto;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganizationRepository {
  createOrganizationWithOwner(input: {
    name: string;
    slug: string;
    domain: string;
    ownerUserId: string;
  }): Promise<{ organization: OrganizationRecord; membership: OrganizationMembershipRecord }>;
  listOrganizationsForUser(
    userId: string,
  ): Promise<Array<{ organization: OrganizationRecord; membership: OrganizationMembershipRecord }>>;
  findOrganizationById(organizationId: string): Promise<OrganizationRecord | null>;
  updateOrganization(input: {
    organizationId: string;
    name?: string;
    domain?: string;
    now: Date;
  }): Promise<OrganizationRecord | null>;
  submitVerificationProof(input: {
    organizationId: string;
    verificationContactEmail: string;
    verificationProofNote: string;
    now: Date;
  }): Promise<OrganizationRecord | null>;
  listOrganizationsByStatus(
    status?: OrganizationVerificationStatusDto,
    limit?: number,
  ): Promise<OrganizationRecord[]>;
  applyVerificationDecision(input: {
    organizationId: string;
    status: OrganizationVerificationStatusDto;
    reviewerUserId: string;
    reason: string;
    now: Date;
  }): Promise<{
    previousStatus: OrganizationVerificationStatusDto;
    organization: OrganizationRecord;
  } | null>;
  findMembership(
    organizationId: string,
    userId: string,
  ): Promise<OrganizationMembershipRecord | null>;
  findMembershipWithOrganization(
    organizationId: string,
    userId: string,
  ): Promise<{ organization: OrganizationRecord; membership: OrganizationMembershipRecord } | null>;
  findMembershipByIdInOrg(
    organizationId: string,
    membershipId: string,
  ): Promise<OrganizationMembershipRecord | null>;
  listMemberships(organizationId: string): Promise<OrganizationMembershipRecord[]>;
  upsertMembership(input: {
    organizationId: string;
    userId: string;
    role: OrgRoleDto;
    now: Date;
  }): Promise<OrganizationMembershipRecord>;
  updateMembershipSafely(input: {
    organizationId: string;
    membershipId: string;
    role?: OrgRoleDto;
    status?: MembershipStatusDto;
    now: Date;
  }): Promise<OrganizationMembershipRecord | null>;
}
