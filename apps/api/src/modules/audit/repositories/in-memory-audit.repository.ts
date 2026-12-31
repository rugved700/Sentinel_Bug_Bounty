import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuditEventRecord } from '../ports/audit.port';
import { AppendAuditEventInput, AuditRepository } from './audit.repository';

const MAX_IN_MEMORY_AUDIT_EVENTS = 10_000;

@Injectable()
export class InMemoryAuditRepository implements AuditRepository {
  private readonly events: AuditEventRecord[] = [];

  async append(input: AppendAuditEventInput): Promise<AuditEventRecord> {
    const record: AuditEventRecord = {
      id: randomUUID(),
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      organizationId: input.organizationId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      metadata: { ...input.metadata },
      createdAt: new Date(),
    };
    if (this.events.length >= MAX_IN_MEMORY_AUDIT_EVENTS) {
      this.events.shift();
    }
    this.events.push(record);
    return { ...record, metadata: { ...record.metadata } };
  }

  async findByOrganization(organizationId: string, limit: number): Promise<AuditEventRecord[]> {
    return this.events
      .filter((event) => event.organizationId === organizationId)
      .slice(-limit)
      .reverse()
      .map((event) => ({ ...event, metadata: { ...event.metadata } }));
  }

  async findRecent(limit: number): Promise<AuditEventRecord[]> {
    return this.events
      .slice(-limit)
      .reverse()
      .map((event) => ({ ...event, metadata: { ...event.metadata } }));
  }
}
