import { AccountStatus } from '@sentinel/contracts';

export const USER_LOOKUP_PORT = Symbol('USER_LOOKUP_PORT');

export interface SafeUserSummary {
  id: string;
  email: string;
  status: AccountStatus;
  emailVerifiedAt: Date | null;
  mfaEnabled: boolean;
}

/**
 * Exported read-only lookup port for other modules.
 * Intentionally excludes passwordHash and MFA secrets.
 */
export interface UserLookupPort {
  findVerifiedUserByEmail(email: string): Promise<SafeUserSummary | null>;
  findUsersByIds(ids: string[]): Promise<Map<string, SafeUserSummary>>;
}
