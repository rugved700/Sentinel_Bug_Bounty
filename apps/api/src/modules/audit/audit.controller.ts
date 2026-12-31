import { Controller, Get, Header, Query, Req, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ADMIN_REASON_HEADER_NAME, AuditEventListResponse } from '@sentinel/contracts';
import { AuthContext, RequestWithAuth } from '../identity-access/auth-context';
import { CurrentAuth } from '../identity-access/decorators/current-auth.decorator';
import { AuthRateLimitGuard } from '../identity-access/guards/auth-rate-limit.guard';
import { PlatformOpsGuard } from '../identity-access/guards/platform-ops.guard';
import { SessionAuthGuard } from '../identity-access/guards/session-auth.guard';
import { AuditService, toAuditEventDto } from './application/audit.service';

@ApiTags('Platform Admin Audit')
@Controller('admin/audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, PlatformOpsGuard, AuthRateLimitGuard)
  @ApiHeader({
    name: ADMIN_REASON_HEADER_NAME,
    required: true,
    description: 'Recorded reason (>= 8 characters) for privileged audit access',
  })
  @ApiOperation({ summary: 'Read platform audit events (platform_operations + MFA + reason)' })
  async listPlatformAudit(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithAuth,
    @Query('limit') limitRaw?: string,
  ): Promise<AuditEventListResponse> {
    const reason = request.adminReason ?? 'unspecified';
    const parsedLimit = limitRaw ? Number(limitRaw) : undefined;
    const effectiveLimit =
      parsedLimit !== undefined && Number.isFinite(parsedLimit) && parsedLimit >= 1
        ? Math.min(100, Math.floor(parsedLimit))
        : 50;

    await this.auditService.record({
      actorUserId: auth.user.id,
      actorRole: 'platform_operations',
      action: 'admin.audit.read',
      targetType: 'audit_log',
      reason,
      metadata: { requestedLimit: effectiveLimit },
    });

    const events = await this.auditService.listAll(effectiveLimit);
    return { items: events.map(toAuditEventDto) };
  }
}
