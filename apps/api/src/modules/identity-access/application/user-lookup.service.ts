import { Inject, Injectable } from '@nestjs/common';
import { normalizeEmail } from '@sentinel/domain';
import { SafeUserSummary, UserLookupPort } from '../ports/user-lookup.port';
import {
  IDENTITY_REPOSITORY,
  IdentityRepository,
  IdentityUserRecord,
} from '../repositories/identity.repository';

function toSafeUserSummary(user: IdentityUserRecord): SafeUserSummary {
  return {
    id: user.id,
    email: user.email,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    mfaEnabled: user.mfaEnabledAt !== null,
  };
}

@Injectable()
export class UserLookupService implements UserLookupPort {
  constructor(
    @Inject(IDENTITY_REPOSITORY) private readonly identityRepository: IdentityRepository,
  ) {}

  async findVerifiedUserByEmail(email: string): Promise<SafeUserSummary | null> {
    const user = await this.identityRepository.findUserByEmail(normalizeEmail(email));
    if (!user || user.status !== 'ACTIVE' || user.emailVerifiedAt === null) {
      return null;
    }
    return toSafeUserSummary(user);
  }

  async findUsersByIds(ids: string[]): Promise<Map<string, SafeUserSummary>> {
    const uniqueIds = Array.from(new Set(ids));
    const users = await this.identityRepository.findUsersByIds(uniqueIds);
    const map = new Map<string, SafeUserSummary>();
    for (const user of users) {
      map.set(user.id, toSafeUserSummary(user));
    }
    return map;
  }
}
