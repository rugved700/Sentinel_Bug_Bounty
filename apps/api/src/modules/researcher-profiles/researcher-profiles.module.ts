import { Module, Provider } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { AuditModule } from '../audit/audit.module';
import { IdentityAccessModule } from '../identity-access/identity-access.module';
import { ResearcherProfilesService } from './application/researcher-profiles.service';
import { InMemoryResearcherProfileRepository } from './repositories/in-memory-researcher-profile.repository';
import { PrismaResearcherProfileRepository } from './repositories/prisma-researcher-profile.repository';
import { RESEARCHER_PROFILE_REPOSITORY } from './repositories/researcher-profile.repository';
import { ResearcherProfilesController } from './researcher-profiles.controller';

const researcherProfileRepositoryProvider: Provider = {
  provide: RESEARCHER_PROFILE_REPOSITORY,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService) =>
    process.env.IDENTITY_REPO_DRIVER === 'memory'
      ? new InMemoryResearcherProfileRepository()
      : new PrismaResearcherProfileRepository(prisma),
};

/**
 * Researcher Profiles module boundary.
 * Owns: public handle/visibility and separated private identity fields.
 * Boundary: never exposes private identity fields via public endpoints; keeps repository private.
 */
@Module({
  imports: [IdentityAccessModule, AuditModule],
  controllers: [ResearcherProfilesController],
  providers: [researcherProfileRepositoryProvider, ResearcherProfilesService],
})
export class ResearcherProfilesModule {}
