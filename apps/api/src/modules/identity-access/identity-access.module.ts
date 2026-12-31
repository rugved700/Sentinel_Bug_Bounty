import { forwardRef, Module, Provider } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { AuditModule } from '../audit/audit.module';
import { AuthApplicationService, SESSION_VALIDATOR_PORT } from './application/auth.service';
import { MfaService } from './application/mfa.service';
import { UserLookupService } from './application/user-lookup.service';
import { AuthController } from './auth.controller';
import { AuthCryptoService } from './crypto/auth-crypto.service';
import { TotpService } from './crypto/totp.service';
import { AuthRateLimiterService, AuthRateLimitGuard } from './guards/auth-rate-limit.guard';
import { CsrfGuard } from './guards/csrf.guard';
import { MfaVerifiedGuard } from './guards/mfa-verified.guard';
import { PlatformOpsGuard } from './guards/platform-ops.guard';
import { SessionAuthGuard } from './guards/session-auth.guard';
import { MfaController } from './mfa.controller';
import { AUTH_MAILER_PORT, InMemoryOutboxAuthMailer } from './ports/auth-mailer.port';
import { USER_LOOKUP_PORT } from './ports/user-lookup.port';
import { InMemoryIdentityRepository } from './repositories/in-memory-identity.repository';
import { IDENTITY_REPOSITORY } from './repositories/identity.repository';
import { PrismaIdentityRepository } from './repositories/prisma-identity.repository';

const identityRepositoryProvider: Provider = {
  provide: IDENTITY_REPOSITORY,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService) =>
    process.env.IDENTITY_REPO_DRIVER === 'memory'
      ? new InMemoryIdentityRepository()
      : new PrismaIdentityRepository(prisma),
};

/**
 * Identity & Access module boundary.
 * Owns: users, server-side cookie sessions, TOTP MFA, auth action tokens, CSRF, and auth rate limits.
 * Boundary: keeps repositories private; exports only guards, SESSION_VALIDATOR_PORT, and USER_LOOKUP_PORT.
 */
@Module({
  imports: [forwardRef(() => AuditModule)],
  controllers: [AuthController, MfaController],
  providers: [
    AuthCryptoService,
    TotpService,
    AuthRateLimiterService,
    AuthRateLimitGuard,
    SessionAuthGuard,
    CsrfGuard,
    MfaVerifiedGuard,
    PlatformOpsGuard,
    AuthApplicationService,
    MfaService,
    UserLookupService,
    {
      provide: SESSION_VALIDATOR_PORT,
      useExisting: AuthApplicationService,
    },
    {
      provide: USER_LOOKUP_PORT,
      useExisting: UserLookupService,
    },
    {
      provide: AUTH_MAILER_PORT,
      useClass: InMemoryOutboxAuthMailer,
    },
    identityRepositoryProvider,
  ],
  exports: [
    AuthCryptoService,
    AuthRateLimiterService,
    AuthRateLimitGuard,
    SessionAuthGuard,
    CsrfGuard,
    MfaVerifiedGuard,
    PlatformOpsGuard,
    SESSION_VALIDATOR_PORT,
    USER_LOOKUP_PORT,
  ],
})
export class IdentityAccessModule {}
