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
  AdminAssetListResponse,
  ProgramAssetDto,
} from '@sentinel/contracts';
import { AuthContext, RequestWithAuth } from '../identity-access/auth-context';
import { CurrentAuth } from '../identity-access/decorators/current-auth.decorator';
import { AuthRateLimitGuard } from '../identity-access/guards/auth-rate-limit.guard';
import { CsrfGuard } from '../identity-access/guards/csrf.guard';
import { PlatformOpsGuard } from '../identity-access/guards/platform-ops.guard';
import { SessionAuthGuard } from '../identity-access/guards/session-auth.guard';
import { ModerationService } from './application/moderation.service';
import { AdminAssetVerificationDecisionDto } from './dto/admin-asset-verification.dto';

@ApiTags('Platform Admin Asset Verification')
@Controller('admin/assets')
export class AdminAssetsController {
  constructor(private readonly moderationService: ModerationService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, PlatformOpsGuard)
  @ApiHeader({
    name: ADMIN_REASON_HEADER_NAME,
    required: true,
    description: 'Recorded reason (>= 8 characters) for privileged asset review access',
  })
  @ApiOperation({ summary: 'List program assets for manual ownership review' })
  listAssets(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithAuth,
    @Query('status') status?: string,
    @Query('limit') limitRaw?: string,
  ): Promise<AdminAssetListResponse> {
    const parsedLimit = limitRaw ? Number(limitRaw) : undefined;
    return this.moderationService.listAssets(
      auth,
      request.adminReason ?? '',
      status,
      parsedLimit,
    );
  }

  @Post(':assetId/verification')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, PlatformOpsGuard, AuthRateLimitGuard)
  @ApiHeader({
    name: ADMIN_REASON_HEADER_NAME,
    required: true,
    description: 'Recorded reason (>= 8 characters) for asset verification decision',
  })
  @ApiOperation({ summary: 'Verify, fail, or revoke a program asset after manual review' })
  decideAssetVerification(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithAuth,
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Body() body: AdminAssetVerificationDecisionDto,
  ): Promise<ProgramAssetDto> {
    return this.moderationService.decideAssetVerification(
      auth,
      request.adminReason ?? '',
      assetId,
      body.decision,
    );
  }
}
