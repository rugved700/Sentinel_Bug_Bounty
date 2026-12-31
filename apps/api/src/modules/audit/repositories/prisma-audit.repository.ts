import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { AuditEventRecord } from '../ports/audit.port';
import { AppendAuditEventInput, AuditRepository } from './audit.repository';

function toRecord(row: {
  id: string;
  actorUserId: string;
  actorRole: string;
  organizationId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  reason: string | null;
  metadata: Prisma.JsonValue;
  createdAt: Date;
}): AuditEventRecord {
  const metadata =
    row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : {};
  return {
    id: row.id,
    actorUserId: row.actorUserId,
    actorRole: row.actorRole,
    organizationId: row.organizationId,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    reason: row.reason,
    metadata,
    createdAt: row.createdAt,
  };
}

@Injectable()
export class PrismaAuditRepository implements AuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  async append(input: AppendAuditEventInput): Promise<AuditEventRecord> {
    const row = await this.prisma.auditEvent.create({
      data: {
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        organizationId: input.organizationId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
        metadata: input.metadata as Prisma.InputJsonValue,
      },
    });
    return toRecord(row);
  }

  async findByOrganization(organizationId: string, limit: number): Promise<AuditEventRecord[]> {
    const rows = await this.prisma.auditEvent.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return rows.map(toRecord);
  }

  async findRecent(limit: number): Promise<AuditEventRecord[]> {
    const rows = await this.prisma.auditEvent.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return rows.map(toRecord);
  }
}
