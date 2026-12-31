import { MembershipStatusDto, OrgRoleDto } from '@sentinel/contracts';
import { ORG_ROLES } from '@sentinel/domain';

export const ORG_ROLE_VALUES: readonly OrgRoleDto[] = ORG_ROLES;
export const MEMBERSHIP_STATUS_VALUES: readonly MembershipStatusDto[] = ['ACTIVE', 'REVOKED'];
