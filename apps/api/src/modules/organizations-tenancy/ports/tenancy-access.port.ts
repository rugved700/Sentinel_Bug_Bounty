import { OrganizationRecord, OrganizationMembershipRecord } from '../repositories/organization.repository';

export const TENANCY_ACCESS_PORT = Symbol('TENANCY_ACCESS_PORT');

export interface TenantMembershipContext {
  organizationId: string;
  organization: OrganizationRecord;
  membership: OrganizationMembershipRecord;
}

/**
 * Exported read-only tenancy port for downstream modules (Programs, Reports, Triage, Rewards).
 */
export interface TenancyAccessPort {
  getActiveMembership(
    organizationId: string,
    userId: string,
  ): Promise<TenantMembershipContext | null>;
  getOrganizationSummary(organizationId: string): Promise<OrganizationRecord | null>;
}
