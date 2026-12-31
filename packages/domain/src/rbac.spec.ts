import { roleRequiresMfa } from './index';
import {
  ADMIN_REASON_MAX_LENGTH,
  ORG_PERMISSIONS,
  ORG_ROLES,
  hasOrgPermission,
  isValidAdminReason,
  isValidDomainName,
  isValidOrgSlug,
  normalizeDomainName,
  normalizeOrgSlug,
} from './rbac';

describe('@sentinel/domain RBAC and organization invariants', () => {
  it('defines expected org roles and permission matrix', () => {
    expect(ORG_ROLES).toEqual([
      'owner_admin',
      'program_manager',
      'triage_analyst',
      'reward_approver',
    ]);
    expect(ORG_PERMISSIONS).toHaveLength(8);

    // owner_admin
    expect(hasOrgPermission('owner_admin', 'org:read')).toBe(true);
    expect(hasOrgPermission('owner_admin', 'org:update')).toBe(true);
    expect(hasOrgPermission('owner_admin', 'org:members:list')).toBe(true);
    expect(hasOrgPermission('owner_admin', 'org:members:manage')).toBe(true);
    expect(hasOrgPermission('owner_admin', 'org:audit:read')).toBe(true);
    expect(hasOrgPermission('owner_admin', 'program:manage')).toBe(true);
    expect(hasOrgPermission('owner_admin', 'report:triage')).toBe(false);
    expect(hasOrgPermission('owner_admin', 'reward:approve')).toBe(false);

    // program_manager
    expect(hasOrgPermission('program_manager', 'org:read')).toBe(true);
    expect(hasOrgPermission('program_manager', 'org:members:list')).toBe(true);
    expect(hasOrgPermission('program_manager', 'program:manage')).toBe(true);
    expect(hasOrgPermission('program_manager', 'report:triage')).toBe(true);
    expect(hasOrgPermission('program_manager', 'org:update')).toBe(false);
    expect(hasOrgPermission('program_manager', 'org:members:manage')).toBe(false);
    expect(hasOrgPermission('program_manager', 'org:audit:read')).toBe(false);
    expect(hasOrgPermission('program_manager', 'reward:approve')).toBe(false);

    // triage_analyst
    expect(hasOrgPermission('triage_analyst', 'org:read')).toBe(true);
    expect(hasOrgPermission('triage_analyst', 'report:triage')).toBe(true);
    expect(hasOrgPermission('triage_analyst', 'org:update')).toBe(false);
    expect(hasOrgPermission('triage_analyst', 'org:members:list')).toBe(false);
    expect(hasOrgPermission('triage_analyst', 'org:members:manage')).toBe(false);
    expect(hasOrgPermission('triage_analyst', 'org:audit:read')).toBe(false);
    expect(hasOrgPermission('triage_analyst', 'program:manage')).toBe(false);
    expect(hasOrgPermission('triage_analyst', 'reward:approve')).toBe(false);

    // reward_approver
    expect(hasOrgPermission('reward_approver', 'org:read')).toBe(true);
    expect(hasOrgPermission('reward_approver', 'reward:approve')).toBe(true);
    expect(hasOrgPermission('reward_approver', 'org:update')).toBe(false);
    expect(hasOrgPermission('reward_approver', 'org:members:list')).toBe(false);
    expect(hasOrgPermission('reward_approver', 'org:members:manage')).toBe(false);
    expect(hasOrgPermission('reward_approver', 'org:audit:read')).toBe(false);
    expect(hasOrgPermission('reward_approver', 'program:manage')).toBe(false);
    expect(hasOrgPermission('reward_approver', 'report:triage')).toBe(false);
  });

  it('requires MFA for owner_admin, reward_approver, and platform_operations', () => {
    expect(roleRequiresMfa('owner_admin')).toBe(true);
    expect(roleRequiresMfa('reward_approver')).toBe(true);
    expect(roleRequiresMfa('platform_operations')).toBe(true);
    expect(roleRequiresMfa('program_manager')).toBe(false);
    expect(roleRequiresMfa('triage_analyst')).toBe(false);
    expect(roleRequiresMfa('researcher')).toBe(false);
  });

  it('normalizes and validates organization slugs', () => {
    expect(normalizeOrgSlug('  Acme-Sec-01  ')).toBe('acme-sec-01');
    expect(isValidOrgSlug('acme-sec-01')).toBe(true);
    expect(isValidOrgSlug('abc')).toBe(true);
    expect(isValidOrgSlug('ab')).toBe(false);
    expect(isValidOrgSlug('-acme')).toBe(false);
    expect(isValidOrgSlug('acme-')).toBe(false);
    expect(isValidOrgSlug('acme--sec')).toBe(false);
    expect(isValidOrgSlug('Acme')).toBe(false);
    expect(isValidOrgSlug('acme_sec')).toBe(false);
  });

  it('normalizes and validates domain names', () => {
    expect(normalizeDomainName('  Example.COM  ')).toBe('example.com');
    expect(isValidDomainName('example.com')).toBe(true);
    expect(isValidDomainName('security.sub-domain.io')).toBe(true);
    expect(isValidDomainName('localhost')).toBe(false);
    expect(isValidDomainName('-example.com')).toBe(false);
    expect(isValidDomainName('example-.com')).toBe(false);
    expect(isValidDomainName('example..com')).toBe(false);
    expect(isValidDomainName('example.123')).toBe(false);
    expect(isValidDomainName('https://example.com')).toBe(false);
  });

  it('validates platform admin reason length', () => {
    expect(isValidAdminReason('short')).toBe(false);
    expect(isValidAdminReason('        ')).toBe(false);
    expect(isValidAdminReason('Investigating ticket #42')).toBe(true);
    expect(isValidAdminReason('a'.repeat(ADMIN_REASON_MAX_LENGTH + 1))).toBe(false);
  });
});
