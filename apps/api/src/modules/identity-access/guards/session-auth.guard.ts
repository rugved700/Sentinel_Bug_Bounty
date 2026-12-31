import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { SESSION_COOKIE_NAME } from '@sentinel/contracts';
import { SESSION_VALIDATOR_PORT, SessionValidatorPort } from '../application/auth.service';
import { RequestWithAuth } from '../auth-context';
import { parseCookies } from '../http/cookies.util';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    @Inject(SESSION_VALIDATOR_PORT) private readonly sessionValidator: SessionValidatorPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const rawCookieHeader = request.headers.cookie;
    const cookieHeader = Array.isArray(rawCookieHeader) ? rawCookieHeader.join('; ') : rawCookieHeader;
    const cookies = parseCookies(cookieHeader);
    const rawSessionToken = cookies[SESSION_COOKIE_NAME];

    if (!rawSessionToken) {
      throw new UnauthorizedException('Authentication required.');
    }

    const authContext = await this.sessionValidator.validateSessionToken(rawSessionToken);
    if (!authContext) {
      throw new UnauthorizedException('Session is invalid or expired.');
    }

    request.authContext = authContext;
    return true;
  }
}
