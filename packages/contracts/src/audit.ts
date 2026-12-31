export interface AuditEventDto {
  id: string;
  actorUserId: string;
  actorRole: string;
  organizationId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AuditEventListResponse {
  items: AuditEventDto[];
}
