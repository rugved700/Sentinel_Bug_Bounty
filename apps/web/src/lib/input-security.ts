import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  containsUnsafeControlChars,
  isValidAssetIdentifier,
  isValidCountryCode,
  isValidDomainName,
  isValidEmailFormat,
  isValidOrgSlug,
  isValidProgramSlug,
  isValidResearcherHandle,
  isValidSafeHttpsUrl,
  normalizeAssetIdentifier,
  normalizeCountryCode,
  normalizeDomainName,
  normalizeEmail,
  normalizeOrgSlug,
  normalizeProgramSlug,
  normalizeResearcherHandle,
  validatePasswordPolicy,
} from '@sentinel/domain';

export const SAFE_EMAIL_MAX_LENGTH = 320;
export const SAFE_TOKEN_MAX_LENGTH = 256;
export const SAFE_SEARCH_MAX_LENGTH = 120;

const EMAIL_LOCAL_ALLOWLIST_REGEX = /^[a-z0-9._%+-]+$/;
const ACTION_TOKEN_ALLOWLIST_REGEX = /^[A-Za-z0-9_-]{16,256}$/;

export function isSafeEmailInput(raw: string): boolean {
  const normalized = normalizeEmail(raw);
  if (!isValidEmailFormat(normalized)) {
    return false;
  }
  const atIndex = normalized.indexOf('@');
  if (atIndex <= 0) {
    return false;
  }
  const local = normalized.slice(0, atIndex);
  return EMAIL_LOCAL_ALLOWLIST_REGEX.test(local);
}

export function isSafeActionToken(raw: string): boolean {
  return ACTION_TOKEN_ALLOWLIST_REGEX.test(raw.trim());
}

export function isSafeLoginPasswordInput(password: string): boolean {
  if (password.length < 1 || password.length > PASSWORD_MAX_LENGTH) {
    return false;
  }
  return !containsUnsafeControlChars(password, false);
}

export function hasControlChars(raw: string, allowNewlines = false): boolean {
  return containsUnsafeControlChars(raw, allowNewlines);
}

export function isRenderableHttpsUrl(raw: string | null | undefined): raw is string {
  return typeof raw === 'string' && isValidSafeHttpsUrl(raw);
}

export {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  isValidAssetIdentifier,
  isValidCountryCode,
  isValidDomainName,
  isValidOrgSlug,
  isValidProgramSlug,
  isValidResearcherHandle,
  normalizeAssetIdentifier,
  normalizeCountryCode,
  normalizeDomainName,
  normalizeEmail,
  normalizeOrgSlug,
  normalizeProgramSlug,
  normalizeResearcherHandle,
  validatePasswordPolicy,
};
