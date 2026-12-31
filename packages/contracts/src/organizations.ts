export type OrgRoleDto = 'owner_admin' | 'program_manager' | 'triage_analyst' | 'reward_approver';

export type OrganizationVerificationStatusDto = 'PENDING_VERIFICATION' | 'VERIFIED' | 'SUSPENDED';

export type MembershipStatusDto = 'ACTIVE' | 'REVOKED';

export interface OrganizationDto {
  id: string;
  name: string;
  slug: string;
  domain: string;
  verificationStatus: OrganizationVerificationStatusDto;
  verificationContactEmail: string | null;
  verificationProofNote: string | null;
  verifiedAt: string | null;
  verificationDecisionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationSummaryDto extends OrganizationDto {
  membershipRole: OrgRoleDto;
}

export interface OrganizationMemberDto {
  id: string;
  organizationId: string;
  userId: string;
  email: string;
  role: OrgRoleDto;
  status: MembershipStatusDto;
  mfaEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrganizationRequest {
  name: string;
  slug: string;
  domain: string;
}

export interface UpdateOrganizationRequest {
  name?: string;
  domain?: string;
}

export interface AddOrganizationMemberRequest {
  email: string;
  role: OrgRoleDto;
}

export interface UpdateOrganizationMemberRequest {
  role?: OrgRoleDto;
  status?: MembershipStatusDto;
}

export interface SubmitOrganizationVerificationRequest {
  verificationContactEmail: string;
  verificationProofNote: string;
}

export interface AdminOrganizationVerificationDecisionRequest {
  decision: OrganizationVerificationStatusDto;
}

export interface AdminOrganizationListResponse {
  items: OrganizationDto[];
}
