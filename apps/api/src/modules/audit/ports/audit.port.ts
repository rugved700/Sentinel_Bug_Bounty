export const AUDIT_WRITER_PORT = Symbol('AUDIT_WRITER_PORT');
export const AUDIT_READER_PORT = Symbol('AUDIT_READER_PORT');

export interface AuditEventRecord {
  id: string;
  actorUserId: string;
  actorRole: string;
  organizationId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface RecordAuditEventInput {
  actorUserId: string;
  actorRole: string;
  organizationId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AuditWriterPort {
  record(input: RecordAuditEventInput): Promise<AuditEventRecord>;
}

export interface AuditReaderPort {
  listByOrganization(organizationId: string, limit?: number): Promise<AuditEventRecord[]>;
  listAll(limit?: number): Promise<AuditEventRecord[]>;
}
