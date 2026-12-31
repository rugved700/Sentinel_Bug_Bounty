import {
  EMAIL_VERIFICATION_TTL_MS,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_RESET_TTL_MS,
  SESSION_TTL_MS,
  isActionTokenUsable,
  isSessionActive,
  isValidEmailFormat,
  normalizeEmail,
  validatePasswordPolicy,
} from './auth';

describe('@sentinel/domain auth invariants', () => {
  it('defines expected auth TTL constants', () => {
    expect(EMAIL_VERIFICATION_TTL_MS).toBe(24 * 60 * 60 * 1000);
    expect(PASSWORD_RESET_TTL_MS).toBe(30 * 60 * 1000);
    expect(SESSION_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it('normalizes and validates email addresses', () => {
    expect(normalizeEmail('  Researcher@Example.COM  ')).toBe('researcher@example.com');
    expect(isValidEmailFormat('researcher@example.com')).toBe(true);
    expect(isValidEmailFormat('bad email@example.com')).toBe(false);
    expect(isValidEmailFormat('a@b@example.com')).toBe(false);
    expect(isValidEmailFormat('missing-tld@localhost')).toBe(false);
    expect(isValidEmailFormat('double-dot@example..com')).toBe(false);
    expect(isValidEmailFormat('.leading@example.com')).toBe(false);
    expect(isValidEmailFormat('trailing.@example.com')).toBe(false);
    expect(isValidEmailFormat('double..dot@example.com')).toBe(false);
    expect(isValidEmailFormat('user@-example.com')).toBe(false);
    expect(isValidEmailFormat('user@example-.com')).toBe(false);
    expect(isValidEmailFormat('user@example.123')).toBe(false);
    expect(isValidEmailFormat('')).toBe(false);
  });

  it('enforces password policy', () => {
    expect(validatePasswordPolicy('short1!').valid).toBe(false);
    expect(validatePasswordPolicy('a'.repeat(PASSWORD_MAX_LENGTH + 1)).valid).toBe(false);
    expect(validatePasswordPolicy(' '.repeat(PASSWORD_MIN_LENGTH)).valid).toBe(false);
    expect(validatePasswordPolicy('OnlyLettersHere').valid).toBe(false);
    expect(validatePasswordPolicy('123456789012345').valid).toBe(false);
    expect(validatePasswordPolicy('ValidPass\u0000word!2026').valid).toBe(false);
    expect(validatePasswordPolicy('ValidPass\nword!2026').valid).toBe(false);
    expect(validatePasswordPolicy('ValidPassphrase!2026')).toEqual({ valid: true });
  });

  it('checks action token usability (expiry and single-use)', () => {
    const now = new Date('2026-12-28T10:00:00.000Z');
    const future = new Date('2026-12-28T10:30:00.000Z');
    const past = new Date('2026-12-28T09:59:59.000Z');

    expect(isActionTokenUsable({ expiresAt: future, consumedAt: null }, now)).toBe(true);
    expect(isActionTokenUsable({ expiresAt: past, consumedAt: null }, now)).toBe(false);
    expect(isActionTokenUsable({ expiresAt: future, consumedAt: past }, now)).toBe(false);
    expect(isActionTokenUsable({ expiresAt: now, consumedAt: null }, now)).toBe(false);
  });

  it('checks session activity (expiry and revocation)', () => {
    const now = new Date('2026-12-28T10:00:00.000Z');
    const future = new Date('2026-12-29T10:00:00.000Z');
    const past = new Date('2026-12-27T10:00:00.000Z');

    expect(isSessionActive({ expiresAt: future, revokedAt: null }, now)).toBe(true);
    expect(isSessionActive({ expiresAt: past, revokedAt: null }, now)).toBe(false);
    expect(isSessionActive({ expiresAt: future, revokedAt: past }, now)).toBe(false);
  });
});
