import { Body, Controller, Get, Header, Param, Put, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  MyResearcherProfileResponse,
  PrivateResearcherProfileDto,
  PublicResearcherProfileDto,
} from '@sentinel/contracts';
import { AuthContext } from '../identity-access/auth-context';
import { CurrentAuth } from '../identity-access/decorators/current-auth.decorator';
import { AuthRateLimitGuard } from '../identity-access/guards/auth-rate-limit.guard';
import { CsrfGuard } from '../identity-access/guards/csrf.guard';
import { SessionAuthGuard } from '../identity-access/guards/session-auth.guard';
import { ResearcherProfilesService } from './application/researcher-profiles.service';
import { UpsertResearcherProfileDto } from './dto/researcher-profile.dto';

@ApiTags('Researcher Profiles')
@Controller('researchers')
export class ResearcherProfilesController {
  constructor(private readonly profilesService: ResearcherProfilesService) {}

  @Get('me/profile')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard)
  @ApiOperation({ summary: 'Get the authenticated researcher profile (public + private fields)' })
  getMyProfile(@CurrentAuth() auth: AuthContext): Promise<MyResearcherProfileResponse> {
    return this.profilesService.getMyProfile(auth.user.id);
  }

  @Put('me/profile')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, AuthRateLimitGuard)
  @ApiOperation({ summary: 'Create or update the authenticated researcher profile' })
  upsertMyProfile(
    @CurrentAuth() auth: AuthContext,
    @Body() body: UpsertResearcherProfileDto,
  ): Promise<PrivateResearcherProfileDto> {
    return this.profilesService.upsertMyProfile(auth, body);
  }

  @Get('public/:handle')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(AuthRateLimitGuard)
  @ApiOperation({ summary: 'Get public researcher profile by handle (strictly excludes private fields)' })
  getPublicProfile(@Param('handle') handle: string): Promise<PublicResearcherProfileDto> {
    return this.profilesService.getPublicProfileByHandle(handle);
  }
}
