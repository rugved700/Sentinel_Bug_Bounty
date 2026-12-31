import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { IdentityAccessModule } from '../identity-access/identity-access.module';
import { OrganizationsTenancyModule } from '../organizations-tenancy/organizations-tenancy.module';
import { ProgramsModule } from '../programs/programs.module';
import { AdminAssetsController } from './admin-assets.controller';
import { AdminProgramsController } from './admin-programs.controller';
import { ModerationService } from './application/moderation.service';
import { ModerationController } from './moderation.controller';

/**
 * Moderation module boundary.
 * Owns: organization/asset verification, abuse cases, disputes, privileged actions.
 * Boundary: privileged actions require verified MFA, recorded reason, and audit event;
 * communicates via ORGANIZATION_VERIFICATION_PORT and ASSET_VERIFICATION_ADMIN_PORT.
 */
@Module({
  imports: [IdentityAccessModule, OrganizationsTenancyModule, ProgramsModule, AuditModule],
  controllers: [ModerationController, AdminAssetsController, AdminProgramsController],
  providers: [ModerationService],
})
export class ModerationModule {}
