export const RESERVED_RESEARCHER_HANDLES = new Set<string>([
  'admin',
  'administrator',
  'api',
  'auth',
  'me',
  'ops',
  'organization',
  'platform',
  'public',
  'researcher',
  'root',
  'security',
  'sentinel',
  'support',
  'system',
]);

export const ORGANIZATION_VERIFICATION_DECISIONS = [
  'PENDING_VERIFICATION',
  'VERIFIED',
  'SUSPENDED',
] as const;

export type OrganizationVerificationDecision =
  (typeof ORGANIZATION_VERIFICATION_DECISIONS)[number];

const HANDLE_REGEX = /^[a-z0-9](?:[a-z0-9_-]{1,38}[a-z0-9])$/;
const COUNTRY_CODE_REGEX = /^[A-Z]{2}$/;
const IPV4_LITERAL_REGEX = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const BLOCKED_URL_HOST_SUFFIXES = ['.localhost', '.local', '.internal', '.home.arpa'];
// eslint-disable-next-line no-control-regex
const STRICT_CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
// eslint-disable-next-line no-control-regex
const MULTILINE_CONTROL_CHAR_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export function containsUnsafeControlChars(value: string, allowNewlines = false): boolean {
  return allowNewlines
    ? MULTILINE_CONTROL_CHAR_REGEX.test(value)
    : STRICT_CONTROL_CHAR_REGEX.test(value);
}

export function normalizeResearcherHandle(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidResearcherHandle(handle: string): boolean {
  if (!HANDLE_REGEX.test(handle)) {
    return false;
  }
  if (handle.includes('--') || handle.includes('__')) {
    return false;
  }
  return !RESERVED_RESEARCHER_HANDLES.has(handle);
}

export function normalizeCountryCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidCountryCode(code: string): boolean {
  return COUNTRY_CODE_REGEX.test(code);
}

export function isValidSafeHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 255) {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') {
    return false;
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    return false;
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || !hostname.includes('.')) {
    return false;
  }
  if (
    IPV4_LITERAL_REGEX.test(hostname) ||
    hostname.startsWith('[') ||
    hostname.includes(':') ||
    hostname === 'localhost' ||
    BLOCKED_URL_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    return false;
  }
  return true;
}

export function isValidVerificationDecision(
  value: string,
): value is OrganizationVerificationDecision {
  return (ORGANIZATION_VERIFICATION_DECISIONS as readonly string[]).includes(value);
}
