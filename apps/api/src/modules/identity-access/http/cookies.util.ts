import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from '@sentinel/contracts';

export function parseCookies(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }

  const result: Record<string, string> = {};
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const separatorIdx = pair.indexOf('=');
    if (separatorIdx <= 0) {
      continue;
    }
    const key = pair.slice(0, separatorIdx).trim();
    const rawValue = pair.slice(separatorIdx + 1).trim();
    if (!key) {
      continue;
    }
    try {
      result[key] = decodeURIComponent(rawValue);
    } catch {
      // Ignore malformed percent-encoding instead of crashing request handling
    }
  }
  return result;
}

export function buildSessionCookie(
  rawToken: string,
  maxAgeSeconds: number,
  isProduction: boolean,
): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ];
  if (isProduction) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildCsrfCookie(
  rawToken: string,
  maxAgeSeconds: number,
  isProduction: boolean,
): string {
  const parts = [
    `${CSRF_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ];
  if (isProduction) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearedSessionCookies(isProduction: boolean): string[] {
  const expired = 'Expires=Thu, 01 Jan 1970 00:00:00 GMT';
  return [
    `${buildSessionCookie('', 0, isProduction)}; ${expired}`,
    `${buildCsrfCookie('', 0, isProduction)}; ${expired}`,
  ];
}
