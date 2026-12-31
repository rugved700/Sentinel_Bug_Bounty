import { containsUnsafeControlChars } from './profile';
import { isValidDomainName } from './rbac';

export const PROGRAM_VISIBILITIES = ['PUBLIC', 'PRIVATE'] as const;
export type ProgramVisibility = (typeof PROGRAM_VISIBILITIES)[number];

export const PROGRAM_STATUSES = ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'PAUSED', 'CLOSED'] as const;
export type ProgramStatus = (typeof PROGRAM_STATUSES)[number];

export const ASSET_TYPES = ['DOMAIN', 'WEB_APP', 'API', 'MOBILE_APP', 'OTHER'] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

export const ASSET_VERIFICATION_METHODS = ['DNS_TXT', 'HTTP_FILE', 'MANUAL_REVIEW'] as const;
export type AssetVerificationMethod = (typeof ASSET_VERIFICATION_METHODS)[number];

export const ASSET_VERIFICATION_STATUSES = [
  'UNVERIFIED',
  'PENDING_MANUAL_REVIEW',
  'VERIFIED',
  'FAILED',
  'REVOKED',
] as const;
export type AssetVerificationStatus = (typeof ASSET_VERIFICATION_STATUSES)[number];

export const ADMIN_ASSET_VERIFICATION_DECISIONS = ['VERIFIED', 'FAILED', 'REVOKED'] as const;
export type AdminAssetVerificationDecision = (typeof ADMIN_ASSET_VERIFICATION_DECISIONS)[number];

export const ADMIN_PROGRAM_REVIEW_DECISIONS = ['APPROVE_PUBLISH', 'REJECT_TO_DRAFT'] as const;
export type AdminProgramReviewDecision = (typeof ADMIN_PROGRAM_REVIEW_DECISIONS)[number];

const PROGRAM_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IPV4_LITERAL_REGEX = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const BLOCKED_ASSET_HOST_SUFFIXES = ['.localhost', '.local', '.internal', '.home.arpa'];

export function normalizeProgramSlug(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidProgramSlug(slug: string): boolean {
  return slug.length >= 3 && slug.length <= 63 && PROGRAM_SLUG_REGEX.test(slug);
}

export function isDomainBackedAssetType(assetType: AssetType): boolean {
  return assetType === 'DOMAIN' || assetType === 'WEB_APP' || assetType === 'API';
}

export function isAllowedVerificationMethod(
  assetType: AssetType,
  method: AssetVerificationMethod,
): boolean {
  if (isDomainBackedAssetType(assetType)) {
    return method === 'DNS_TXT' || method === 'HTTP_FILE' || method === 'MANUAL_REVIEW';
  }
  return method === 'MANUAL_REVIEW';
}

export function normalizeAssetIdentifier(assetType: AssetType, raw: string): string {
  const trimmed = raw.trim();
  return isDomainBackedAssetType(assetType) ? trimmed.toLowerCase() : trimmed;
}

export function isValidAssetIdentifier(assetType: AssetType, identifier: string): boolean {
  if (identifier.length < 3 || identifier.length > 253) {
    return false;
  }
  if (isDomainBackedAssetType(assetType)) {
    if (!isValidDomainName(identifier)) {
      return false;
    }
    if (
      IPV4_LITERAL_REGEX.test(identifier) ||
      identifier.startsWith('[') ||
      identifier.includes(':') ||
      identifier === 'localhost' ||
      BLOCKED_ASSET_HOST_SUFFIXES.some((suffix) => identifier.endsWith(suffix))
    ) {
      return false;
    }
    return true;
  }
  return !containsUnsafeControlChars(identifier, false);
}

export function buildAssetVerificationToken(randomHex: string): string {
  return `sentinel-verify=${randomHex}`;
}

export function buildDnsTxtRecordHost(domain: string): string {
  return `_sentinel-verify.${domain}`;
}

export function buildHttpVerificationUrl(domain: string): string {
  return `https://${domain}/.well-known/sentinel-verification.txt`;
}

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) {
    return null;
  }
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return null;
    }
    const n = Number(part);
    if (n < 0 || n > 255) {
      return null;
    }
    nums.push(n);
  }
  return [nums[0]!, nums[1]!, nums[2]!, nums[3]!];
}

function isPrivateOrReservedIpv4(octets: [number, number, number, number]): boolean {
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) {
    return true;
  }
  if (a === 100 && b >= 64 && b <= 127) {
    return true; // CGNAT 100.64.0.0/10
  }
  if (a === 169 && b === 254) {
    return true; // Link-local & cloud metadata 169.254.0.0/16
  }
  if (a === 172 && b >= 16 && b <= 31) {
    return true; // RFC1918 172.16.0.0/12
  }
  if (a === 192 && b === 168) {
    return true; // RFC1918 192.168.0.0/16
  }
  if (a === 192 && b === 0 && (octets[2] === 0 || octets[2] === 2)) {
    return true; // TEST-NET-1 / IETF protocol assignments
  }
  if (a === 192 && b === 88 && octets[2] === 99) {
    return true; // 6to4 relay anycast 192.88.99.0/24
  }
  if (a === 198 && (b === 18 || b === 19)) {
    return true; // Benchmarking 198.18.0.0/15
  }
  if (a === 198 && b === 51 && octets[2] === 100) {
    return true; // TEST-NET-2 198.51.100.0/24
  }
  if (a === 203 && b === 0 && octets[2] === 113) {
    return true; // TEST-NET-3 203.0.113.0/24
  }
  if (a >= 224) {
    return true; // Multicast and reserved
  }
  return false;
}

function expandIpv6(raw: string): string[] | null {
  const cleaned = raw.split('%')[0]?.toLowerCase() ?? '';
  if (!cleaned) {
    return null;
  }
  const sides = cleaned.split('::');
  if (sides.length > 2) {
    return null;
  }
  const left = sides[0] ? sides[0].split(':').filter(Boolean) : [];
  const right = sides.length === 2 && sides[1] ? sides[1].split(':').filter(Boolean) : [];

  if (sides.length === 1 && left.length !== 8) {
    return null;
  }
  const missing = 8 - (left.length + right.length);
  if (missing < 0) {
    return null;
  }
  return [...left, ...Array<string>(missing).fill('0'), ...right];
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const trimmed = ip.trim().toLowerCase();
  if (!trimmed) {
    return true;
  }

  const ipv4 = parseIpv4Octets(trimmed);
  if (ipv4) {
    return isPrivateOrReservedIpv4(ipv4);
  }

  if (!trimmed.includes(':')) {
    return true;
  }

  // Normalize IPv6 addresses containing dotted IPv4 tail (e.g., ::ffff:127.0.0.1, 64:ff9b::93.184.216.34)
  let ipv6ToParse = trimmed;
  if (trimmed.includes('.')) {
    const lastColon = trimmed.lastIndexOf(':');
    const embeddedIpv4 = parseIpv4Octets(trimmed.slice(lastColon + 1));
    if (!embeddedIpv4) {
      return true;
    }
    const [a, b, c, d] = embeddedIpv4;
    const highHex = ((a << 8) | b).toString(16);
    const lowHex = ((c << 8) | d).toString(16);
    ipv6ToParse = `${trimmed.slice(0, lastColon + 1)}${highHex}:${lowHex}`;
  }

  const groups = expandIpv6(ipv6ToParse);
  if (!groups || groups.length !== 8) {
    return true;
  }
  const vals = groups.map((g) => parseInt(g, 16));
  if (vals.some((v) => Number.isNaN(v) || v < 0 || v > 0xffff)) {
    return true;
  }

  const isUnspecified = vals.every((v) => v === 0);
  const isLoopback = vals.slice(0, 7).every((v) => v === 0) && vals[7] === 1;
  if (isUnspecified || isLoopback) {
    return true;
  }

  // IPv4-mapped IPv6 hex form: ::ffff:7f00:0001
  const isV4Mapped = vals.slice(0, 5).every((v) => v === 0) && vals[5] === 0xffff;
  if (isV4Mapped) {
    const a = (vals[6]! >>> 8) & 0xff;
    const b = vals[6]! & 0xff;
    const c = (vals[7]! >>> 8) & 0xff;
    const d = vals[7]! & 0xff;
    return isPrivateOrReservedIpv4([a, b, c, d]);
  }

  // Deprecated IPv4-compatible IPv6 hex form: ::a.b.c.d
  const isV4Compatible = vals.slice(0, 6).every((v) => v === 0);
  if (isV4Compatible) {
    return true;
  }

  // NAT64 well-known (64:ff9b::/96) and local-use (64:ff9b:1::/48)
  if (vals[0] === 0x0064 && vals[1] === 0xff9b) {
    return true;
  }

  // 6to4 (2002::/16) and documentation (2001:db8::/32)
  if (vals[0] === 0x2002) {
    return true;
  }
  if (vals[0] === 0x2001 && vals[1] === 0x0db8) {
    return true;
  }

  const first = vals[0]!;
  if ((first & 0xfe00) === 0xfc00) {
    return true; // ULA fc00::/7
  }
  if ((first & 0xffc0) === 0xfe80) {
    return true; // Link-local fe80::/10
  }
  if ((first & 0xffc0) === 0xfec0) {
    return true; // Deprecated site-local fec0::/10
  }
  if ((first & 0xff00) === 0xff00) {
    return true; // Multicast ff00::/8
  }
  return false;
}

export function isValidAssetVerificationStatus(value: string): value is AssetVerificationStatus {
  return (ASSET_VERIFICATION_STATUSES as readonly string[]).includes(value);
}

export function isValidAdminAssetVerificationDecision(
  value: string,
): value is AdminAssetVerificationDecision {
  return (ADMIN_ASSET_VERIFICATION_DECISIONS as readonly string[]).includes(value);
}

export function isValidProgramStatus(value: string): value is ProgramStatus {
  return (PROGRAM_STATUSES as readonly string[]).includes(value);
}

export function isValidAdminProgramReviewDecision(
  value: string,
): value is AdminProgramReviewDecision {
  return (ADMIN_PROGRAM_REVIEW_DECISIONS as readonly string[]).includes(value);
}

export function canTransitionProgramStatus(input: {
  from: ProgramStatus;
  to: ProgramStatus;
  visibility: ProgramVisibility;
  actor: 'org' | 'platform_operations';
}): { allowed: boolean; reason?: string } {
  const { from, to, visibility, actor } = input;
  if (from === 'CLOSED') {
    return { allowed: false, reason: 'Closed programs cannot be reopened or transitioned.' };
  }
  if (from === to) {
    return { allowed: false, reason: `Program is already in ${from} status.` };
  }
  if (to === 'CLOSED') {
    return { allowed: true };
  }
  if (from === 'DRAFT' && to === 'IN_REVIEW' && actor === 'org') {
    return { allowed: true };
  }
  if (from === 'DRAFT' && to === 'PUBLISHED' && actor === 'org') {
    if (visibility === 'PUBLIC') {
      return {
        allowed: false,
        reason:
          'Public programs require Platform Operations review before publishing. Submit for review first.',
      };
    }
    return { allowed: true };
  }
  if (from === 'IN_REVIEW' && (to === 'PUBLISHED' || to === 'DRAFT')) {
    if (actor !== 'platform_operations') {
      return {
        allowed: false,
        reason: 'Only Platform Operations can approve or reject programs in review.',
      };
    }
    return { allowed: true };
  }
  if (from === 'PUBLISHED' && to === 'PAUSED' && actor === 'org') {
    return { allowed: true };
  }
  if (from === 'PAUSED' && to === 'PUBLISHED' && actor === 'org') {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: `Transition from ${from} to ${to} is not permitted for ${actor}.`,
  };
}

export function evaluateProgramPublishReadiness(input: {
  organizationVerificationStatus: string;
  assets: ReadonlyArray<{
    id: string;
    inScope: boolean;
    verificationStatus: AssetVerificationStatus;
  }>;
  versionCount?: number;
}): {
  publishable: boolean;
  unverifiedInScopeAssetIds: string[];
  reasons: string[];
} {
  const reasons: string[] = [];
  if (input.organizationVerificationStatus !== 'VERIFIED') {
    reasons.push('Organization must be verified before publishing a program.');
  }

  const inScopeAssets = input.assets.filter((asset) => asset.inScope);
  if (inScopeAssets.length === 0) {
    reasons.push('At least one in-scope asset is required before publishing.');
  }

  const unverifiedInScopeAssetIds = inScopeAssets
    .filter((asset) => asset.verificationStatus !== 'VERIFIED')
    .map((asset) => asset.id);

  if (unverifiedInScopeAssetIds.length > 0) {
    reasons.push(
      `${unverifiedInScopeAssetIds.length} in-scope asset(s) are not verified and cannot be published.`,
    );
  }

  if (input.versionCount !== undefined && input.versionCount < 1) {
    reasons.push('At least one immutable scope and rules version is required before publishing.');
  }

  return {
    publishable: reasons.length === 0,
    unverifiedInScopeAssetIds,
    reasons,
  };
}
