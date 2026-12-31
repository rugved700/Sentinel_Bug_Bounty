import { Inject, Injectable } from '@nestjs/common';
import { AuditEventDto } from '@sentinel/contracts';
import { nowUtcIso } from '@sentinel/domain';
import {
  AuditEventRecord,
  AuditReaderPort,
  AuditWriterPort,
  RecordAuditEventInput,
} from '../ports/audit.port';
import { AUDIT_REPOSITORY, AuditRepository } from '../repositories/audit.repository';

const SENSITIVE_KEY_PATTERN =
  /password|passphrase|secret|token|cookie|authorization|hash|otp|totp|credential|api[_-]?key|private[_-]?key/i;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;
const MAX_STRING_LENGTH = 500;
const MAX_OBJECT_KEYS = 50;

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 4) {
    return '[truncated]';
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    return value.length > MAX_STRING_LENGTH
      ? `${value.slice(0, MAX_STRING_LENGTH)}...[truncated]`
      : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    let keyCount = 0;
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (keyCount >= MAX_OBJECT_KEYS) {
        clean._truncated = true;
        break;
      }
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        clean[key] = '[redacted]';
      } else {
        clean[key] = sanitizeValue(entry, depth + 1);
      }
      keyCount += 1;
    }
    return clean;
  }
  const asString = String(value);
  return asString.length > MAX_STRING_LENGTH
    ? `${asString.slice(0, MAX_STRING_LENGTH)}...[truncated]`
    : asString;
}

export function sanitizeAuditMetadata(metadata?: Record<string, unknown>): Record<string, unknown> {
  if (!metadata) {
    return {};
  }
  return sanitizeValue(metadata, 0) as Record<string, unknown>;
}

export function toAuditEventDto(record: AuditEventRecord): AuditEventDto {
  return {
    id: record.id,
    actorUserId: record.actorUserId,
    actorRole: record.actorRole,
    organizationId: record.organizationId,
    action: record.action,
    targetType: record.targetType,
    targetId: record.targetId,
    reason: record.reason,
    metadata: record.metadata,
    createdAt: nowUtcIso(record.createdAt),
  };
}

@Injectable()
export class AuditService implements AuditWriterPort, AuditReaderPort {
  constructor(@Inject(AUDIT_REPOSITORY) private readonly auditRepository: AuditRepository) {}

  record(input: RecordAuditEventInput): Promise<AuditEventRecord> {
    return this.auditRepository.append({
      actorUserId: input.actorUserId,
      actorRole: input.actorRole.slice(0, 40),
      organizationId: input.organizationId ?? null,
      action: input.action.slice(0, 100),
      targetType: input.targetType.slice(0, 60),
      targetId: input.targetId ? input.targetId.slice(0, 128) : null,
      reason: input.reason ? input.reason.trim().slice(0, 500) : null,
      metadata: sanitizeAuditMetadata(input.metadata),
    });
  }

  listByOrganization(organizationId: string, limit?: number): Promise<AuditEventRecord[]> {
    const safeLimit = this.clampLimit(limit);
    return this.auditRepository.findByOrganization(organizationId, safeLimit);
  }

  listAll(limit?: number): Promise<AuditEventRecord[]> {
    const safeLimit = this.clampLimit(limit);
    return this.auditRepository.findRecent(safeLimit);
  }

  private clampLimit(limit?: number): number {
    if (!limit || !Number.isFinite(limit) || limit < 1) {
      return DEFAULT_LIMIT;
    }
    return Math.min(MAX_LIMIT, Math.floor(limit));
  }
}
