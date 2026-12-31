import { SetMetadata } from '@nestjs/common';
import { OrgPermission } from '@sentinel/domain';

export const ORG_PERMISSION_METADATA_KEY = 'sentinel:org_permission';

export const RequireOrgPermission = (permission: OrgPermission) =>
  SetMetadata(ORG_PERMISSION_METADATA_KEY, permission);
