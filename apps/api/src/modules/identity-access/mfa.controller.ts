import { Body, Controller, Header, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { MfaEnrollResponse, MfaStatusResponse } from '@sentinel/contracts';
import { MfaService } from './application/mfa.service';
import { AuthContext } from './auth-context';
import { CurrentAuth } from './decorators/current-auth.decorator';
import { MfaCodeDto } from './dto/mfa.dto';
import { AuthRateLimitGuard } from './guards/auth-rate-limit.guard';
import { CsrfGuard } from './guards/csrf.guard';
import { SessionAuthGuard } from './guards/session-auth.guard';

@ApiTags('Authentication MFA')
@Controller('auth/mfa')
export class MfaController {
  constructor(private readonly mfaService: MfaService) {}

  @Post('enroll')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, AuthRateLimitGuard)
  @ApiOperation({ summary: 'Generate a pending RFC 6238 TOTP secret for MFA enrollment' })
  enroll(@CurrentAuth() auth: AuthContext): Promise<MfaEnrollResponse> {
    return this.mfaService.enroll(auth);
  }

  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, AuthRateLimitGuard)
  @ApiOperation({ summary: 'Confirm TOTP enrollment and mark current session MFA-verified' })
  confirm(@CurrentAuth() auth: AuthContext, @Body() body: MfaCodeDto): Promise<MfaStatusResponse> {
    return this.mfaService.confirm(auth, body.code);
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard, AuthRateLimitGuard)
  @ApiOperation({ summary: 'Verify TOTP code to elevate current session for privileged actions' })
  verify(@CurrentAuth() auth: AuthContext, @Body() body: MfaCodeDto): Promise<MfaStatusResponse> {
    return this.mfaService.verify(auth, body.code);
  }
}
