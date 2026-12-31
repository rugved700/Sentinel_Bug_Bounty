import { OrganizationDto, OrganizationVerificationStatusDto } from '@sentinel/contracts';

export const ORGANIZATION_VERIFICATION_PORT = Symbol('ORGANIZATION_VERIFICATION_PORT');

/**
 * Exported interface allowing ModerationModule to review and verify/suspend organizations
 * without importing OrganizationsTenancyModule's private repository.
 */
export interface OrganizationVerificationPort {
  listOrganizationsForAdmin(
    status?: OrganizationVerificationStatusDto,
    limit?: number,
  ): Promise<OrganizationDto[]>;
  applyVerificationDecision(input: {
    organizationId: string;
    status: OrganizationVerificationStatusDto;
    reviewerUserId: string;
    reason: string;
  }): Promise<{
    previousStatus: OrganizationVerificationStatusDto;
    organization: OrganizationDto;
  } | null>;
}
