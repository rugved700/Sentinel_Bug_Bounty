export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmailFormat(normalizedEmail: string): boolean {
  if (normalizedEmail.length === 0 || normalizedEmail.length > 320) {
    return false;
  }
  if (/[\s\p{C}]/u.test(normalizedEmail)) {
    return false;
  }
  const atIndex = normalizedEmail.indexOf('@');
  if (atIndex <= 0 || atIndex !== normalizedEmail.lastIndexOf('@')) {
    return false;
  }
  const local = normalizedEmail.slice(0, atIndex);
  const domain = normalizedEmail.slice(atIndex + 1);
  if (local.length > 64 || domain.length < 3 || domain.length > 255) {
    return false;
  }
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return false;
  }
  if (domain.startsWith('.') || domain.endsWith('.') || !domain.includes('.') || domain.includes('..')) {
    return false;
  }
  const labels = domain.split('.');
  if (labels.length < 2) {
    return false;
  }
  for (const label of labels) {
    if (
      label.length === 0 ||
      label.length > 63 ||
      label.startsWith('-') ||
      label.endsWith('-') ||
      !/^[a-z0-9-]+$/.test(label)
    ) {
      return false;
    }
  }
  const tld = labels[labels.length - 1] ?? '';
  if (!/^[a-z]{2,63}$/.test(tld)) {
    return false;
  }
  return true;
}

export type PasswordPolicyResult = { valid: true } | { valid: false; reason: string };

export function validatePasswordPolicy(password: string): PasswordPolicyResult {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { valid: false, reason: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.` };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return { valid: false, reason: `Password must be at most ${PASSWORD_MAX_LENGTH} characters.` };
  }
  if (/[\p{Cc}\p{Cf}]/u.test(password)) {
    return { valid: false, reason: 'Password cannot contain control characters.' };
  }
  if (password.trim().length === 0) {
    return { valid: false, reason: 'Password cannot be whitespace only.' };
  }
  const hasLetter = /\p{L}/u.test(password);
  const hasDigitOrSymbol = /[\p{N}\p{P}\p{S}]/u.test(password);
  if (!hasLetter || !hasDigitOrSymbol) {
    return {
      valid: false,
      reason: 'Password must contain at least one letter and one number or symbol.',
    };
  }
  return { valid: true };
}

export function isActionTokenUsable(
  token: { expiresAt: Date; consumedAt: Date | null },
  now: Date = new Date(),
): boolean {
  return token.consumedAt === null && token.expiresAt.getTime() > now.getTime();
}

export function isSessionActive(
  session: { expiresAt: Date; revokedAt: Date | null },
  now: Date = new Date(),
): boolean {
  return session.revokedAt === null && session.expiresAt.getTime() > now.getTime();
}
