import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CsrfTokenResponse,
  LoginResponse,
  MeResponse,
  MessageResponse,
  SESSION_COOKIE_NAME,
  VerifyEmailResponse,
} from '@sentinel/contracts';
import type { Response } from 'express';
import { AuthApplicationService } from './application/auth.service';
import { AuthContext, RequestWithAuth } from './auth-context';
import { CurrentAuth } from './decorators/current-auth.decorator';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth.dto';
import { AuthRateLimitGuard } from './guards/auth-rate-limit.guard';
import { CsrfGuard } from './guards/csrf.guard';
import { SessionAuthGuard } from './guards/session-auth.guard';
import {
  buildClearedSessionCookies,
  buildCsrfCookie,
  buildSessionCookie,
  parseCookies,
} from './http/cookies.util';
import { AUTH_MAILER_PORT, AuthMailMessage, InMemoryOutboxAuthMailer } from './ports/auth-mailer.port';
import { normalizeEmail } from '@sentinel/domain';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthApplicationService,
    @Inject(AUTH_MAILER_PORT) private readonly authMailer: InMemoryOutboxAuthMailer,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(AuthRateLimitGuard)
  @ApiOperation({ summary: 'Register a new account and send verification email' })
  register(@Body() body: RegisterDto): Promise<MessageResponse> {
    return this.authService.register(body);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(AuthRateLimitGuard)
  @ApiOperation({ summary: 'Verify an account email address using a single-use token' })
  verifyEmail(@Body() body: VerifyEmailDto): Promise<VerifyEmailResponse> {
    return this.authService.verifyEmail(body.token);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(AuthRateLimitGuard)
  @ApiOperation({ summary: 'Sign in and issue server-side HttpOnly session cookie + CSRF token' })
  async login(
    @Body() body: LoginDto,
    @Req() request: RequestWithAuth,
    @Res({ passthrough: true }) response: Response,
  ): Promise<LoginResponse> {
    const userAgentHeader = request.headers['user-agent'];
    const userAgent = Array.isArray(userAgentHeader) ? userAgentHeader[0] : userAgentHeader;
    const rawCookieHeader = request.headers.cookie;
    const cookieHeader = Array.isArray(rawCookieHeader) ? rawCookieHeader.join('; ') : rawCookieHeader;
    const existingSessionToken = parseCookies(cookieHeader)[SESSION_COOKIE_NAME] ?? null;
    const result = await this.authService.login(body, {
      ipAddress: request.ip ?? request.socket?.remoteAddress ?? null,
      userAgent: userAgent ?? null,
      existingSessionToken,
    });

    const isProduction = process.env.NODE_ENV === 'production';
    response.setHeader('Set-Cookie', [
      buildSessionCookie(result.rawSessionToken, result.maxAgeSeconds, isProduction),
      buildCsrfCookie(result.rawCsrfToken, result.maxAgeSeconds, isProduction),
    ]);

    return {
      user: result.user,
      csrfToken: result.rawCsrfToken,
    };
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard)
  @ApiOperation({ summary: 'Return the currently authenticated user profile' })
  me(@CurrentAuth() auth: AuthContext): MeResponse {
    return { user: this.authService.toAuthenticatedUserDto(auth.user, auth.session) };
  }

  @Get('csrf')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard)
  @ApiOperation({ summary: 'Rotate and return a fresh session-bound CSRF token' })
  async csrf(
    @CurrentAuth() auth: AuthContext,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CsrfTokenResponse> {
    const rotated = await this.authService.rotateCsrfToken(auth.session);
    const isProduction = process.env.NODE_ENV === 'production';
    response.setHeader(
      'Set-Cookie',
      buildCsrfCookie(rotated.rawCsrfToken, rotated.maxAgeSeconds, isProduction),
    );
    return { csrfToken: rotated.rawCsrfToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  @ApiOperation({ summary: 'Revoke the current server-side session and clear auth cookies' })
  async logout(
    @CurrentAuth() auth: AuthContext,
    @Res({ passthrough: true }) response: Response,
  ): Promise<MessageResponse> {
    await this.authService.logout(auth);
    const isProduction = process.env.NODE_ENV === 'production';
    response.setHeader('Set-Cookie', buildClearedSessionCookies(isProduction));
    return { message: 'Logged out.' };
  }

  @Post('password/forgot')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(AuthRateLimitGuard)
  @ApiOperation({ summary: 'Request a single-use password reset token' })
  forgotPassword(@Body() body: ForgotPasswordDto): Promise<MessageResponse> {
    return this.authService.forgotPassword(body.email);
  }

  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(AuthRateLimitGuard)
  @ApiOperation({ summary: 'Reset password using a single-use token and revoke active sessions' })
  resetPassword(@Body() body: ResetPasswordDto): Promise<MessageResponse> {
    return this.authService.resetPassword(body);
  }

  @Get('dev-outbox')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @UseGuards(AuthRateLimitGuard)
  @ApiOperation({ summary: 'Local demo only: fetch latest synthetic outbox token when explicitly enabled' })
  getDevOutbox(@Query('email') emailRaw?: string): { item: AuthMailMessage | null } {
    if (process.env.NODE_ENV === 'production' || process.env.ENABLE_DEV_OUTBOX !== 'true') {
      throw new NotFoundException();
    }
    if (typeof emailRaw !== 'string' || emailRaw.trim().length === 0) {
      throw new BadRequestException('email query parameter is required.');
    }
    const filterEmail = normalizeEmail(emailRaw);
    const messages = this.authMailer.getDispatchedMessages();
    const latest = [...messages].reverse().find((entry) => entry.to === filterEmail);
    return { item: latest ?? null };
  }
}
