import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health/health.controller';
import { HealthService } from './health/health.service';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { AuditModule } from './modules/audit/audit.module';
import { IdentityAccessModule } from './modules/identity-access/identity-access.module';
import { ModerationModule } from './modules/moderation/moderation.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { OrganizationsTenancyModule } from './modules/organizations-tenancy/organizations-tenancy.module';
import { ProgramsModule } from './modules/programs/programs.module';
import { ReportsModule } from './modules/reports/reports.module';
import { ResearcherProfilesModule } from './modules/researcher-profiles/researcher-profiles.module';
import { RewardsModule } from './modules/rewards/rewards.module';
import { TriageModule } from './modules/triage/triage.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    PrismaModule,
    IdentityAccessModule,
    OrganizationsTenancyModule,
    ResearcherProfilesModule,
    ProgramsModule,
    ReportsModule,
    TriageModule,
    RewardsModule,
    NotificationsModule,
    ModerationModule,
    AuditModule,
  ],
  controllers: [HealthController],
  providers: [HealthService],
})
export class AppModule {}
