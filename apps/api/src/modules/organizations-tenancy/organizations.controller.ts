import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuditEventListResponse,
  OrganizationDto,
  OrganizationMemberDto,
  OrganizationSummaryDto,
} from '@sentinel/contracts';
import { AuthContext } from '../identity-access/auth-context';
import { CurrentAuth } from '../identity-access/decorators/current-auth.decorator';
import { AuthRateLimitGuard } from '../identity-access/guards/auth-rate-limit.guard';
import { CsrfGuard } from '../identity-access/guards/csrf.guard';
import { MfaVerifiedGuard } from '../identity-access/guards/mfa-verified.guard';
import { SessionAuthGuard } from '../identity-access/guards/session-auth.guard';
import { OrganizationsService } from './application/organizations.service';
import { RequireOrgPermission } from './decorators/require-org-permission.decorator';
import {
  AddOrganizationMemberDto,
  CreateOrganizationDto,
  SubmitOrganizationVerificationDto,
  UpdateOrganizationDto,
  UpdateOrganizationMemberDto,
} from './dto/organizations.dto';
import { OrgRoleGuard, RequestWithTenant } from './guards/org-role.guard';

@ApiTags('Organizations')
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, MfaVerifiedGuard, AuthRateLimitGuard)
  @ApiOperation({ summary: 'Create an organization workspace (verified TOTP MFA required)' })
  create(
    @CurrentAuth() auth: AuthContext,
    @Body() body: CreateOrganizationDto,
  ): Promise<OrganizationSummaryDto> {
    return this.organizationsService.createOrganization(auth, body);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard)
  @ApiOperation({ summary: 'List organizations where the caller has an active membership' })
  listMine(@CurrentAuth() auth: AuthContext): Promise<{ items: OrganizationSummaryDto[] }> {
    return this.organizationsService
      .listMyOrganizations(auth.user.id)
      .then((items) => ({ items }));
  }

  @Get(':organizationId')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, OrgRoleGuard)
  @RequireOrgPermission('org:read')
  @ApiOperation({ summary: 'Get details for an organization where caller is an active member' })
  getOne(@Req() request: RequestWithTenant): OrganizationDto {
    return this.organizationsService.formatOrganization(request.tenantContext!.organization);
  }

  @Patch(':organizationId')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('org:update')
  @ApiOperation({ summary: 'Update organization settings (owner_admin + verified MFA)' })
  update(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() body: UpdateOrganizationDto,
  ): Promise<OrganizationDto> {
    return this.organizationsService.updateOrganization(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      body,
    );
  }

  @Get(':organizationId/members')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, OrgRoleGuard)
  @RequireOrgPermission('org:members:list')
  @ApiOperation({ summary: 'List organization members (owner_admin or program_manager)' })
  listMembers(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
  ): Promise<{ items: OrganizationMemberDto[] }> {
    return this.organizationsService.listMembers(organizationId).then((items) => ({ items }));
  }

  @Post(':organizationId/members')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('org:members:manage')
  @ApiOperation({ summary: 'Add a verified user to an organization (owner_admin + MFA)' })
  addMember(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() body: AddOrganizationMemberDto,
  ): Promise<OrganizationMemberDto> {
    return this.organizationsService.addMember(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      body,
    );
  }

  @Patch(':organizationId/members/:membershipId')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('org:members:manage')
  @ApiOperation({ summary: 'Update or revoke an organization membership (owner_admin + MFA)' })
  updateMember(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @Body() body: UpdateOrganizationMemberDto,
  ): Promise<OrganizationMemberDto> {
    return this.organizationsService.updateMember(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      membershipId,
      body,
    );
  }

  @Get(':organizationId/audit')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, OrgRoleGuard)
  @RequireOrgPermission('org:audit:read')
  @ApiOperation({ summary: 'Read tenant audit events (owner_admin + verified MFA)' })
  listAudit(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query('limit') limitRaw?: string,
  ): Promise<AuditEventListResponse> {
    const parsedLimit = limitRaw ? Number(limitRaw) : undefined;
    return this.organizationsService.listOrganizationAudit(organizationId, parsedLimit);
  }

  @Post(':organizationId/verification-request')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, OrgRoleGuard, AuthRateLimitGuard)
  @RequireOrgPermission('org:update')
  @ApiOperation({ summary: 'Submit domain/contact proof for admin organization verification' })
  submitVerificationRequest(
    @CurrentAuth() auth: AuthContext,
    @Req() request: RequestWithTenant,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() body: SubmitOrganizationVerificationDto,
  ): Promise<OrganizationDto> {
    return this.organizationsService.submitVerificationRequest(
      auth,
      request.tenantContext!.membership.role,
      organizationId,
      body,
      request.tenantContext!.organization,
    );
  }
}
