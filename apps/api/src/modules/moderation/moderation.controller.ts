import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ADMIN_REASON_HEADER_NAME,
  AdminOrganizationListResponse,
  OrganizationDto,
} from '@sentinel/contracts';
import { AuthContext, RequestWithAuth } from '../identity-access/auth-context';
import { CurrentAuth } from '../identity-access/decorators/current-auth.decorator';
import { CsrfGuard } from '../identity-access/guards/csrf.guard';
import { PlatformOpsGuard } from '../identity-access/guards/platform-ops.guard';
import { SessionAuthGuard } from '../identity-access/guards/session-auth.guard';
import { ModerationService } from './application/moderation.service';
import { AdminOrganizationVerificationDecisionDto } from './dto/admin-organization-verification.dto';

@ApiTags('Platform Admin Organization Verification')
@Controller('admin/organizations')
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, PlatformOpsGuard)
  @ApiHeader({
    name: ADMIN_REASON_HEADER_NAME,
    required: true,
    description: 'Recorded reason (>= 8 characters) for privileged organization review access',
  })
  @ApiOperation({ summary: 'List organizations for platform_operations verification review' })
  listOrganizations(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithAuth,
    @Query('status') status?: string,
    @Query('limit') limitRaw?: string,
  ): Promise<AdminOrganizationListResponse> {
    const parsedLimit = limitRaw ? Number(limitRaw) : undefined;
    return this.moderationService.listOrganizations(
      auth,
      request.adminReason ?? '',
      status,
      parsedLimit,
    );
  }

  @Post(':organizationId/verification')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, PlatformOpsGuard)
  @ApiHeader({
    name: ADMIN_REASON_HEADER_NAME,
    required: true,
    description: 'Recorded reason (>= 8 characters) for verification decision',
  })
  @ApiOperation({ summary: 'Verify, suspend, or return an organization to pending review' })
  decideVerification(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithAuth,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() body: AdminOrganizationVerificationDecisionDto,
  ): Promise<OrganizationDto> {
    return this.moderationService.decideOrganizationVerification(
      auth,
      request.adminReason ?? '',
      organizationId,
      body.decision,
    );
  }
}
