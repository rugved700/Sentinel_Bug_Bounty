import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OrgPermission, hasOrgPermission, roleRequiresMfa } from '@sentinel/domain';
import { RequestWithAuth } from '../../identity-access/auth-context';
import { ORG_PERMISSION_METADATA_KEY } from '../decorators/require-org-permission.decorator';
import {
  TENANCY_ACCESS_PORT,
  TenancyAccessPort,
  TenantMembershipContext,
} from '../ports/tenancy-access.port';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RequestWithTenant extends RequestWithAuth {
  tenantContext?: TenantMembershipContext;
}

@Injectable()
export class OrgRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TENANCY_ACCESS_PORT) private readonly tenancyAccess: TenancyAccessPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithTenant>();
    const auth = request.authContext;
    if (!auth) {
      throw new ForbiddenException('Authentication context required.');
    }

    // Tenant ID comes exclusively from route param, never from headers/body
    const organizationId = request.params?.organizationId;
    if (!organizationId || typeof organizationId !== 'string') {
      throw new ForbiddenException('Organization scope is required.');
    }
    // Validate UUID format before querying Prisma/PostgreSQL (guards run before ParseUUIDPipe)
    if (!UUID_REGEX.test(organizationId)) {
      throw new BadRequestException('Invalid organization ID.');
    }

    const requiredPermission = this.reflector.getAllAndOverride<OrgPermission | undefined>(
      ORG_PERMISSION_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requiredPermission) {
      // Deny by default when permission metadata is missing
      throw new ForbiddenException('Access denied.');
    }

    const membershipContext = await this.tenancyAccess.getActiveMembership(
      organizationId,
      auth.user.id,
    );
    if (!membershipContext) {
      throw new ForbiddenException('Access denied to this organization.');
    }

    if (membershipContext.organization.verificationStatus === 'SUSPENDED') {
      throw new ForbiddenException('Organization is suspended.');
    }

    if (!hasOrgPermission(membershipContext.membership.role, requiredPermission)) {
      throw new ForbiddenException('Insufficient organization role permissions.');
    }

    if (roleRequiresMfa(membershipContext.membership.role)) {
      if (auth.user.mfaEnabledAt === null || auth.session.mfaVerifiedAt === null) {
        throw new ForbiddenException('Verified TOTP MFA is required for this privileged role.');
      }
    }

    request.tenantContext = membershipContext;
    return true;
  }
}
