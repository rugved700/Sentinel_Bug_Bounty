import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { CSRF_HEADER_NAME } from '@sentinel/contracts';
import { RequestWithAuth } from '../auth-context';
import { AuthCryptoService } from '../crypto/auth-crypto.service';

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly cryptoService: AuthCryptoService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const authContext = request.authContext;
    if (!authContext) {
      throw new ForbiddenException('Invalid or missing CSRF token.');
    }

    const headerValue = request.headers[CSRF_HEADER_NAME];
    const providedToken = Array.isArray(headerValue) ? headerValue[0] : headerValue;
    if (!providedToken || typeof providedToken !== 'string') {
      throw new ForbiddenException('Invalid or missing CSRF token.');
    }

    const providedHash = this.cryptoService.sha256Hex(providedToken.trim());
    const matches = this.cryptoService.constantTimeHexEqual(
      providedHash,
      authContext.session.csrfTokenHash,
    );
    if (!matches) {
      throw new ForbiddenException('Invalid or missing CSRF token.');
    }

    return true;
  }
}
