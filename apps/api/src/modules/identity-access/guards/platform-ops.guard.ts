import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ADMIN_REASON_HEADER_NAME } from '@sentinel/contracts';
import { isValidAdminReason } from '@sentinel/domain';
import { RequestWithAuth } from '../auth-context';

@Injectable()
export class PlatformOpsGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const auth = request.authContext;

    if (!auth || !auth.user.isPlatformOperations) {
      throw new ForbiddenException('Platform operations access required.');
    }

    if (auth.user.mfaEnabledAt === null || auth.session.mfaVerifiedAt === null) {
      throw new ForbiddenException('Verified TOTP MFA is required for platform operations.');
    }

    const rawHeader = request.headers[ADMIN_REASON_HEADER_NAME];
    const reason = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    if (typeof reason !== 'string' || !isValidAdminReason(reason)) {
      throw new BadRequestException(
        'A valid X-Admin-Reason header (8–500 characters) is required for platform operations.',
      );
    }

    request.adminReason = reason.trim();
    return true;
  }
}
