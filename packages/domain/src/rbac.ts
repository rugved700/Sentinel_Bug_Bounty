export const ORG_ROLES = [
  'owner_admin',
  'program_manager',
  'triage_analyst',
  'reward_approver',
] as const;

export type OrgRole = (typeof ORG_ROLES)[number];

export const ORG_PERMISSIONS = [
  'org:read',
  'org:update',
  'org:members:list',
  'org:members:manage',
  'org:audit:read',
  'program:manage',
  'report:triage',
  'reward:approve',
] as const;

export type OrgPermission = (typeof ORG_PERMISSIONS)[number];

const ORG_ROLE_PERMISSION_MATRIX: Record<OrgRole, readonly OrgPermission[]> = {
  owner_admin: [
    'org:read',
    'org:update',
    'org:members:list',
    'org:members:manage',
    'org:audit:read',
    'program:manage',
  ],
  program_manager: ['org:read', 'org:members:list', 'program:manage', 'report:triage'],
  triage_analyst: ['org:read', 'report:triage'],
  reward_approver: ['org:read', 'reward:approve'],
};

export function hasOrgPermission(role: OrgRole, permission: OrgPermission): boolean {
  return ORG_ROLE_PERMISSION_MATRIX[role].includes(permission);
}

export function normalizeOrgSlug(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidOrgSlug(slug: string): boolean {
  if (slug.length < 3 || slug.length > 63) {
    return false;
  }
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

export function normalizeDomainName(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidDomainName(domain: string): boolean {
  if (domain.length < 3 || domain.length > 253) {
    return false;
  }
  if (/[\s\p{C}]/u.test(domain) || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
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
  return /^[a-z]{2,63}$/.test(tld);
}

export const ADMIN_REASON_MIN_LENGTH = 8;
export const ADMIN_REASON_MAX_LENGTH = 500;

export function isValidAdminReason(reason: string): boolean {
  const trimmed = reason.trim();
  return trimmed.length >= ADMIN_REASON_MIN_LENGTH && trimmed.length <= ADMIN_REASON_MAX_LENGTH;
}
