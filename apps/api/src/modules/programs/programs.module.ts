import { Module, Provider } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { AuditModule } from '../audit/audit.module';
import { IdentityAccessModule } from '../identity-access/identity-access.module';
import { OrganizationsTenancyModule } from '../organizations-tenancy/organizations-tenancy.module';
import { ProgramsService } from './application/programs.service';
import { ASSET_VERIFICATION_ADMIN_PORT } from './ports/asset-verification-admin.port';
import {
  ASSET_VERIFICATION_PROBER_PORT,
  NodeAssetVerificationProber,
} from './ports/asset-verification-prober.port';
import { PROGRAM_REVIEW_ADMIN_PORT } from './ports/program-review-admin.port';
import { ProgramsController } from './programs.controller';
import { InMemoryProgramRepository } from './repositories/in-memory-program.repository';
import { PrismaProgramRepository } from './repositories/prisma-program.repository';
import { PROGRAM_REPOSITORY } from './repositories/program.repository';

const programRepositoryProvider: Provider = {
  provide: PROGRAM_REPOSITORY,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService) =>
    process.env.IDENTITY_REPO_DRIVER === 'memory'
      ? new InMemoryProgramRepository()
      : new PrismaProgramRepository(prisma),
};

/**
 * Programs module boundary.
 * Owns: program drafts, assets, asset verification (DNS TXT, SSRF-safe HTTP file, manual review),
 * and publish-readiness enforcement (unverified in-scope assets cannot be published).
 * Keeps PROGRAM_REPOSITORY private; exports ASSET_VERIFICATION_ADMIN_PORT and ProgramsService.
 */
@Module({
  imports: [IdentityAccessModule, OrganizationsTenancyModule, AuditModule],
  controllers: [ProgramsController],
  providers: [
    programRepositoryProvider,
    { provide: ASSET_VERIFICATION_PROBER_PORT, useClass: NodeAssetVerificationProber },
    ProgramsService,
    { provide: ASSET_VERIFICATION_ADMIN_PORT, useExisting: ProgramsService },
    { provide: PROGRAM_REVIEW_ADMIN_PORT, useExisting: ProgramsService },
  ],
  exports: [ASSET_VERIFICATION_ADMIN_PORT, PROGRAM_REVIEW_ADMIN_PORT, ProgramsService],
})
export class ProgramsModule {}
