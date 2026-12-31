import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AssetVerificationResultResponse,
  ProgramAssetDto,
  ProgramDto,
  ProgramPublishReadinessDto,
  ProgramVersionDto,
} from '@sentinel/contracts';
import { AuthContext } from '../identity-access/auth-context';
import { CurrentAuth } from '../identity-access/decorators/current-auth.decorator';
import { AuthRateLimitGuard } from '../identity-access/guards/auth-rate-limit.guard';
import { CsrfGuard } from '../identity-access/guards/csrf.guard';
import { SessionAuthGuard } from '../identity-access/guards/session-auth.guard';
import { RequireOrgPermission } from '../organizations-tenancy/decorators/require-org-permission.decorator';
import { OrgRoleGuard, RequestWithTenant } from '../organizations-tenancy/guards/org-role.guard';
import { ProgramsService } from './application/programs.service';
import {
  AddProgramAssetDto,
  CreateProgramDraftDto,
  CreateProgramVersionDto,
  StartAssetVerificationDto,
  UpdateProgramDraftDto,
} from './dto/programs.dto';

@ApiTags('Programs & Assets')
@Controller('organizations/:organizationId/programs')
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('program:manage')
  @ApiOperation({ summary: 'Create a program draft (owner_admin with MFA or program_manager)' })
  createDraft(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() body: CreateProgramDraftDto,
  ): Promise<ProgramDto> {
    return this.programsService.createDraft(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      body,
    );
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, OrgRoleGuard)
  @RequireOrgPermission('org:read')
  @ApiOperation({ summary: 'List programs for an organization' })
  listPrograms(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query('limit') limitRaw?: string,
  ): Promise<{ items: ProgramDto[] }> {
    const parsedLimit = limitRaw ? Number(limitRaw) : undefined;
    return this.programsService
      .listPrograms(organizationId, parsedLimit)
      .then((items) => ({ items }));
  }

  @Get(':programId')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, OrgRoleGuard)
  @RequireOrgPermission('org:read')
  @ApiOperation({ summary: 'Get a program within the organization' })
  getProgram(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
  ): Promise<ProgramDto> {
    return this.programsService.getProgram(organizationId, programId);
  }

  @Patch(':programId')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('program:manage')
  @ApiOperation({ summary: 'Update a draft program' })
  updateDraft(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() body: UpdateProgramDraftDto,
  ): Promise<ProgramDto> {
    return this.programsService.updateDraft(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      programId,
      body,
    );
  }

  @Get(':programId/publish-readiness')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, OrgRoleGuard)
  @RequireOrgPermission('org:read')
  @ApiOperation({ summary: 'Check whether all in-scope assets and org are verified for publishing' })
  getPublishReadiness(
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
  ): Promise<ProgramPublishReadinessDto> {
    return this.programsService.getPublishReadiness(
      organizationId,
      programId,
      request.tenantContext!.organization.verificationStatus,
    );
  }

  @Post(':programId/publish-preflight')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('program:manage')
  @ApiOperation({ summary: 'Enforce publish gate: rejects programs with unverified in-scope assets' })
  runPublishPreflight(
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
  ): Promise<ProgramPublishReadinessDto> {
    return this.programsService.assertPublishPreflight(
      organizationId,
      programId,
      request.tenantContext!.organization.verificationStatus,
    );
  }

  @Post(':programId/assets')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('program:manage')
  @ApiOperation({ summary: 'Add an unverified asset to a draft program with a unique challenge token' })
  addAsset(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() body: AddProgramAssetDto,
  ): Promise<ProgramAssetDto> {
    return this.programsService.addAsset(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      programId,
      body,
    );
  }

  @Get(':programId/assets')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, OrgRoleGuard)
  @RequireOrgPermission('org:read')
  @ApiOperation({ summary: 'List assets for a program' })
  listAssets(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
  ): Promise<{ items: ProgramAssetDto[] }> {
    return this.programsService
      .listAssets(organizationId, programId)
      .then((items) => ({ items }));
  }

  @Post(':programId/assets/:assetId/verify')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('program:manage')
  @ApiOperation({
    summary: 'Verify asset ownership via DNS TXT, SSRF-safe HTTP file, or manual review request',
  })
  verifyAsset(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Body() body: StartAssetVerificationDto,
  ): Promise<AssetVerificationResultResponse> {
    return this.programsService.verifyAsset(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      programId,
      assetId,
      body,
    );
  }

  @Post(':programId/versions')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('program:manage')
  @ApiOperation({ summary: 'Create a new immutable scope and rules version for a program' })
  createVersion(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() body: CreateProgramVersionDto,
  ): Promise<ProgramVersionDto> {
    return this.programsService.createVersion(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      programId,
      body,
    );
  }

  @Get(':programId/versions')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, OrgRoleGuard)
  @RequireOrgPermission('org:read')
  @ApiOperation({ summary: 'List immutable scope and rules versions for a program' })
  listVersions(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
    @Query('limit') limitRaw?: string,
  ): Promise<{ items: ProgramVersionDto[] }> {
    const parsedLimit = limitRaw ? Number(limitRaw) : undefined;
    return this.programsService
      .listVersions(organizationId, programId, parsedLimit)
      .then((items) => ({ items }));
  }

  @Get(':programId/versions/:versionNumber')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, OrgRoleGuard)
  @RequireOrgPermission('org:read')
  @ApiOperation({ summary: 'Get a specific immutable program version by version number' })
  getVersion(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
    @Param('versionNumber', ParseIntPipe) versionNumber: number,
  ): Promise<ProgramVersionDto> {
    return this.programsService.getVersion(organizationId, programId, versionNumber);
  }

  @Post(':programId/submit-review')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('program:manage')
  @ApiOperation({ summary: 'Submit a verified draft program for Platform Operations review' })
  submitForReview(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
  ): Promise<ProgramDto> {
    return this.programsService.submitForReview(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      programId,
    );
  }

  @Post(':programId/publish')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('program:manage')
  @ApiOperation({
    summary: 'Publish a private draft program or resume a paused program (public drafts require admin review)',
  })
  publishProgram(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
  ): Promise<ProgramDto> {
    return this.programsService.publishProgram(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      programId,
    );
  }

  @Post(':programId/pause')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('program:manage')
  @ApiOperation({ summary: 'Pause a published program' })
  pauseProgram(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
  ): Promise<ProgramDto> {
    return this.programsService.pauseProgram(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      programId,
    );
  }

  @Post(':programId/close')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('program:manage')
  @ApiOperation({ summary: 'Permanently close a program' })
  closeProgram(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('programId', ParseUUIDPipe) programId: string,
  ): Promise<ProgramDto> {
    return this.programsService.closeProgram(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      programId,
    );
  }
}
