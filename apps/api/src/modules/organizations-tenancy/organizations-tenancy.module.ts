import { Module, Provider } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { AuditModule } from '../audit/audit.module';
import { IdentityAccessModule } from '../identity-access/identity-access.module';
import { OrganizationsService } from './application/organizations.service';
import { OrgRoleGuard } from './guards/org-role.guard';
import { OrganizationsController } from './organizations.controller';
import { ORGANIZATION_VERIFICATION_PORT } from './ports/organization-verification.port';
import { TENANCY_ACCESS_PORT } from './ports/tenancy-access.port';
import { InMemoryOrganizationRepository } from './repositories/in-memory-organization.repository';
import { ORGANIZATION_REPOSITORY } from './repositories/organization.repository';
import { PrismaOrganizationRepository } from './repositories/prisma-organization.repository';

const organizationRepositoryProvider: Provider = {
  provide: ORGANIZATION_REPOSITORY,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService) =>
    process.env.IDENTITY_REPO_DRIVER === 'memory'
      ? new InMemoryOrganizationRepository()
      : new PrismaOrganizationRepository(prisma),
};

/**
 * Organizations & Tenancy module boundary.
 * Owns: workspaces, memberships, tenant context.
 * Boundary: never trusts tenant IDs supplied by headers/body; keeps ORGANIZATION_REPOSITORY private.
 * Exports: OrgRoleGuard and TENANCY_ACCESS_PORT.
 */
@Module({
  imports: [IdentityAccessModule, AuditModule],
  controllers: [OrganizationsController],
  providers: [
    organizationRepositoryProvider,
    OrganizationsService,
    OrgRoleGuard,
    { provide: TENANCY_ACCESS_PORT, useExisting: OrganizationsService },
    { provide: ORGANIZATION_VERIFICATION_PORT, useExisting: OrganizationsService },
  ],
  exports: [OrgRoleGuard, TENANCY_ACCESS_PORT, ORGANIZATION_VERIFICATION_PORT],
})
export class OrganizationsTenancyModule {}
