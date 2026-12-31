import { AuditEventRecord } from '../ports/audit.port';

export const AUDIT_REPOSITORY = Symbol('AUDIT_REPOSITORY');

export interface AppendAuditEventInput {
  actorUserId: string;
  actorRole: string;
  organizationId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
}

/**
 * Append-only audit repository contract.
 * Intentionally exposes NO update or delete methods.
 */
export interface AuditRepository {
  append(input: AppendAuditEventInput): Promise<AuditEventRecord>;
  findByOrganization(organizationId: string, limit: number): Promise<AuditEventRecord[]>;
  findRecent(limit: number): Promise<AuditEventRecord[]>;
}
