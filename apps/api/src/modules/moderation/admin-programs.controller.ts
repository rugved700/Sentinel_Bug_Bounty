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
  AdminProgramListResponse,
  ProgramDto,
} from '@sentinel/contracts';
import { AuthContext, RequestWithAuth } from '../identity-access/auth-context';
import { CurrentAuth } from '../identity-access/decorators/current-auth.decorator';
import { AuthRateLimitGuard } from '../identity-access/guards/auth-rate-limit.guard';
import { CsrfGuard } from '../identity-access/guards/csrf.guard';
import { PlatformOpsGuard } from '../identity-access/guards/platform-ops.guard';
import { SessionAuthGuard } from '../identity-access/guards/session-auth.guard';
import { ModerationService } from './application/moderation.service';
import { AdminProgramReviewDecisionDto } from './dto/admin-program-review.dto';

@ApiTags('Platform Admin Program Review')
@Controller('admin/programs')
export class AdminProgramsController {
  constructor(private readonly moderationService: ModerationService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, PlatformOpsGuard)
  @ApiHeader({
    name: ADMIN_REASON_HEADER_NAME,
    required: true,
    description: 'Recorded reason (>= 8 characters) for privileged program review access',
  })
  @ApiOperation({ summary: 'List programs for Platform Operations publication review' })
  listPrograms(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithAuth,
    @Query('status') status?: string,
    @Query('limit') limitRaw?: string,
  ): Promise<AdminProgramListResponse> {
    const parsedLimit = limitRaw ? Number(limitRaw) : undefined;
    return this.moderationService.listPrograms(
      auth,
      request.adminReason ?? '',
      status,
      parsedLimit,
    );
  }

  @Post(':programId/review')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, PlatformOpsGuard, AuthRateLimitGuard)
  @ApiHeader({
    name: ADMIN_REASON_HEADER_NAME,
    required: true,
    description: 'Recorded reason (>= 8 characters) for program review decision',
  })
  @ApiOperation({ summary: 'Approve and publish or reject a program back to draft' })
  reviewProgram(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithAuth,
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() body: AdminProgramReviewDecisionDto,
  ): Promise<ProgramDto> {
    return this.moderationService.reviewProgram(
      auth,
      request.adminReason ?? '',
      programId,
      body.decision,
    );
  }
}
