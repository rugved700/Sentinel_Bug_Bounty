import { forwardRef, Module, Provider } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { IdentityAccessModule } from '../identity-access/identity-access.module';
import { AuditService } from './application/audit.service';
import { AuditController } from './audit.controller';
import { AUDIT_READER_PORT, AUDIT_WRITER_PORT } from './ports/audit.port';
import { AUDIT_REPOSITORY } from './repositories/audit.repository';
import { InMemoryAuditRepository } from './repositories/in-memory-audit.repository';
import { PrismaAuditRepository } from './repositories/prisma-audit.repository';

const auditRepositoryProvider: Provider = {
  provide: AUDIT_REPOSITORY,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService) =>
    process.env.IDENTITY_REPO_DRIVER === 'memory'
      ? new InMemoryAuditRepository()
      : new PrismaAuditRepository(prisma),
};

/**
 * Audit module boundary.
 * Owns: append-only audit events and authorized aggregates.
 * Boundary: keeps AUDIT_REPOSITORY private; exposes NO update/delete methods.
 * Exports: AUDIT_WRITER_PORT and AUDIT_READER_PORT only.
 */
@Module({
  imports: [forwardRef(() => IdentityAccessModule)],
  controllers: [AuditController],
  providers: [
    auditRepositoryProvider,
    AuditService,
    { provide: AUDIT_WRITER_PORT, useExisting: AuditService },
    { provide: AUDIT_READER_PORT, useExisting: AuditService },
  ],
  exports: [AUDIT_WRITER_PORT, AUDIT_READER_PORT],
})
export class AuditModule {}
