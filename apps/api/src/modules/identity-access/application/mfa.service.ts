import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { MfaEnrollResponse, MfaStatusResponse } from '@sentinel/contracts';
import { AUDIT_WRITER_PORT, AuditWriterPort } from '../../audit/ports/audit.port';
import { AuthContext } from '../auth-context';
import { TotpService } from '../crypto/totp.service';
import { IDENTITY_REPOSITORY, IdentityRepository } from '../repositories/identity.repository';

@Injectable()
export class MfaService {
  constructor(
    @Inject(IDENTITY_REPOSITORY) private readonly identityRepository: IdentityRepository,
    @Inject(AUDIT_WRITER_PORT) private readonly auditWriter: AuditWriterPort,
    private readonly totpService: TotpService,
  ) {}

  async enroll(auth: AuthContext): Promise<MfaEnrollResponse> {
    if (auth.user.mfaEnabledAt !== null) {
      throw new BadRequestException('TOTP MFA is already enabled for this account.');
    }

    const secretBase32 = this.totpService.generateBase32Secret();
    const encryptedSecret = this.totpService.encryptSecret(secretBase32);
    const now = new Date();

    await this.identityRepository.setPendingMfaSecret({
      userId: auth.user.id,
      encryptedSecret,
      now,
    });

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole: auth.user.isPlatformOperations ? 'platform_operations' : 'user',
      action: 'auth.mfa.enroll_started',
      targetType: 'user',
      targetId: auth.user.id,
    });

    return {
      secretBase32,
      otpauthUri: this.totpService.buildOtpAuthUri(auth.user.email, secretBase32),
    };
  }

  async confirm(auth: AuthContext, code: string): Promise<MfaStatusResponse> {
    if (auth.user.mfaEnabledAt !== null) {
      throw new BadRequestException('TOTP MFA is already enabled for this account.');
    }
    if (!auth.user.mfaPendingSecretEncrypted) {
      throw new BadRequestException('No pending MFA enrollment found. Start enrollment first.');
    }

    const secretBase32 = this.totpService.decryptSecret(auth.user.mfaPendingSecretEncrypted);
    const verification = this.totpService.verifyTotpCode(
      secretBase32,
      code,
      auth.user.mfaLastUsedStep,
    );
    if (!verification.valid) {
      throw new BadRequestException('Invalid or already-used TOTP code.');
    }

    const now = new Date();
    const confirmed = await this.identityRepository.confirmMfaAndVerifySession({
      userId: auth.user.id,
      sessionId: auth.session.id,
      encryptedSecret: auth.user.mfaPendingSecretEncrypted,
      matchedStep: verification.matchedStep,
      now,
    });
    if (!confirmed) {
      throw new BadRequestException('Invalid or already-used TOTP code.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole: auth.user.isPlatformOperations ? 'platform_operations' : 'user',
      action: 'auth.mfa.enabled',
      targetType: 'user',
      targetId: auth.user.id,
    });

    return {
      mfaEnabled: true,
      mfaVerifiedInSession: true,
      message: 'TOTP MFA enabled and verified for this session.',
    };
  }

  async verify(auth: AuthContext, code: string): Promise<MfaStatusResponse> {
    if (auth.user.mfaEnabledAt === null || !auth.user.mfaSecretEncrypted) {
      throw new BadRequestException('TOTP MFA is not enabled for this account.');
    }

    const secretBase32 = this.totpService.decryptSecret(auth.user.mfaSecretEncrypted);
    const verification = this.totpService.verifyTotpCode(
      secretBase32,
      code,
      auth.user.mfaLastUsedStep,
    );
    if (!verification.valid) {
      throw new BadRequestException('Invalid or already-used TOTP code.');
    }

    const now = new Date();
    const updated = await this.identityRepository.recordMfaVerificationAndMarkSession({
      userId: auth.user.id,
      sessionId: auth.session.id,
      matchedStep: verification.matchedStep,
      now,
    });
    if (!updated) {
      throw new BadRequestException('Invalid or already-used TOTP code.');
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole: auth.user.isPlatformOperations ? 'platform_operations' : 'user',
      action: 'auth.mfa.verified',
      targetType: 'session',
      targetId: auth.session.id,
    });

    return {
      mfaEnabled: true,
      mfaVerifiedInSession: true,
      message: 'TOTP MFA verified for this session.',
    };
  }
}
