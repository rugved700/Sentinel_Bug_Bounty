import { ExecutionContext, createParamDecorator } from '@nestjs/common';
import { AuthContext, RequestWithAuth } from '../auth-context';

export const CurrentAuth = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthContext => {
    const request = ctx.switchToHttp().getRequest<RequestWithAuth>();
    if (!request.authContext) {
      throw new Error('AuthContext missing on request; ensure SessionAuthGuard is applied.');
    }
    return request.authContext;
  },
);
