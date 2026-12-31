import { ADMIN_REASON_HEADER_NAME, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '@sentinel/contracts';

const DEFAULT_API_URL = 'http://localhost:4000/api/v1';
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const MAX_JSON_BODY_BYTES = 64 * 1024;
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_COOKIE_TOKEN_LENGTH = 256;
const MAX_ADMIN_REASON_LENGTH = 500;
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_URL).replace(/\/+$/, '');

export function encodePathSegment(segment: string): string {
  return encodeURIComponent(segment.trim());
}

let cachedCsrfToken: string | null = null;

export function setCachedCsrfToken(token: string | null): void {
  cachedCsrfToken = token;
}

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const cookies = document.cookie.split(';');
  for (const part of cookies) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const name = trimmed.slice(0, eqIndex);
    if (name === CSRF_COOKIE_NAME) {
      const rawValue = trimmed.slice(eqIndex + 1);
      try {
        const decoded = decodeURIComponent(rawValue);
        if (decoded.length === 0 || decoded.length > MAX_COOKIE_TOKEN_LENGTH) {
          return null;
        }
        if (CONTROL_CHAR_REGEX.test(decoded)) {
          return null;
        }
        return decoded;
      } catch {
        return null;
      }
    }
  }
  return null;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  adminReason?: string;
  skipCsrf?: boolean;
}

async function ensureCsrfToken(): Promise<string | null> {
  // Prefer the live cookie first so logins/rotations from other tabs never leave a stale cached token
  const fromCookie = readCsrfCookie();
  if (fromCookie) {
    cachedCsrfToken = fromCookie;
    return fromCookie;
  }
  if (cachedCsrfToken) {
    return cachedCsrfToken;
  }
  try {
    const response = await fetch(`${API_BASE_URL}/auth/csrf`, {
      method: 'GET',
      credentials: 'include',
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as { csrfToken?: string };
    if (typeof data.csrfToken === 'string' && data.csrfToken.length > 0) {
      cachedCsrfToken = data.csrfToken;
      return data.csrfToken;
    }
    return null;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  if (
    typeof path !== 'string' ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('\\') ||
    CONTROL_CHAR_REGEX.test(path)
  ) {
    throw new ApiError(400, 'Invalid API request path.');
  }

  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {};

  let serializedBody: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    serializedBody = JSON.stringify(options.body);
    if (new TextEncoder().encode(serializedBody).byteLength > MAX_JSON_BODY_BYTES) {
      throw new ApiError(413, 'Request payload exceeds the 64 KB limit.');
    }
  }
  if (options.adminReason !== undefined) {
    const trimmedReason = options.adminReason.trim();
    if (trimmedReason.length > MAX_ADMIN_REASON_LENGTH || CONTROL_CHAR_REGEX.test(trimmedReason)) {
      throw new ApiError(400, 'Invalid admin reason header.');
    }
    if (trimmedReason.length > 0) {
      headers[ADMIN_REASON_HEADER_NAME] = trimmedReason;
    }
  }
  if (STATE_CHANGING_METHODS.has(method) && !options.skipCsrf) {
    const token = await ensureCsrfToken();
    if (token) {
      headers[CSRF_HEADER_NAME] = token;
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: 'include',
      headers,
      body: serializedBody,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(408, 'Request timed out. Please try again.');
    }
    throw new ApiError(0, 'Unable to reach the Project Sentinel API. Check that apps/api is running.');
  } finally {
    clearTimeout(timeoutId);
  }

  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    if (response.status === 401) {
      setCachedCsrfToken(null);
    }
    let message = `Request failed (${response.status}).`;
    if (payload && typeof payload === 'object' && 'message' in payload) {
      const rawMessage = (payload as { message?: unknown }).message;
      if (Array.isArray(rawMessage)) {
        message = rawMessage.join(' ');
      } else if (typeof rawMessage === 'string' && rawMessage.trim().length > 0) {
        message = rawMessage;
      }
    }
    throw new ApiError(response.status, message);
  }

  return payload as T;
}
