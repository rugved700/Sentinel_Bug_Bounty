import {
  CLOSED_REPORT_STATES,
  MFA_REQUIRED_ROLES,
  PLATFORM_ROLES,
  REPORT_STATES,
  REWARD_STATES,
  nowUtcIso,
  roleRequiresMfa,
} from './index';

describe('@sentinel/domain baseline constants and helpers', () => {
  it('defines all 12 distinct report states per CLAUDE.md section 6', () => {
    expect(REPORT_STATES).toHaveLength(12);
    expect(new Set(REPORT_STATES).size).toBe(12);
    expect(REPORT_STATES).toContain('INFORMATIVE');
    expect(REPORT_STATES).toContain('OUT_OF_SCOPE');
    expect(REPORT_STATES).toContain('DISPUTED');
  });

  it('defines closed report states as a strict subset of REPORT_STATES', () => {
    expect(CLOSED_REPORT_STATES).toEqual([
      'REJECTED',
      'DUPLICATE',
      'INFORMATIVE',
      'OUT_OF_SCOPE',
      'SPAM',
    ]);
    for (const state of CLOSED_REPORT_STATES) {
      expect(REPORT_STATES).toContain(state);
    }
  });

  it('defines the 4 independent reward states', () => {
    expect(REWARD_STATES).toEqual(['PROPOSED', 'APPROVED', 'REJECTED', 'PAID']);
  });

  it('enforces MFA requirement for privileged roles only', () => {
    expect(PLATFORM_ROLES).toHaveLength(6);
    expect(MFA_REQUIRED_ROLES).toEqual(['owner_admin', 'reward_approver', 'platform_operations']);
    expect(roleRequiresMfa('owner_admin')).toBe(true);
    expect(roleRequiresMfa('reward_approver')).toBe(true);
    expect(roleRequiresMfa('platform_operations')).toBe(true);
    expect(roleRequiresMfa('researcher')).toBe(false);
    expect(roleRequiresMfa('program_manager')).toBe(false);
    expect(roleRequiresMfa('triage_analyst')).toBe(false);
  });

  it('formats timestamps as UTC ISO-8601 strings ending in Z', () => {
    const fixedDate = new Date('2026-12-28T07:00:00.000Z');
    const formatted = nowUtcIso(fixedDate);
    expect(formatted).toBe('2026-12-28T07:00:00.000Z');
    expect(formatted.endsWith('Z')).toBe(true);
  });
});
