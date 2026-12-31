import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestWithAuth } from '../auth-context';

@Injectable()
export class MfaVerifiedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const auth = request.authContext;
    if (!auth || auth.user.mfaEnabledAt === null || auth.session.mfaVerifiedAt === null) {
      throw new ForbiddenException('Verified TOTP MFA is required for this action.');
    }
    return true;
  }
}
