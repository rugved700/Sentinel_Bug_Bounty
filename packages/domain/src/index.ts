export const REPORT_STATES = [
  'SUBMITTED',
  'TRIAGE',
  'NEEDS_INFORMATION',
  'ACCEPTED',
  'RESOLVED',
  'DUPLICATE',
  'REJECTED',
  'INFORMATIVE',
  'OUT_OF_SCOPE',
  'SPAM',
  'WITHDRAWN',
  'DISPUTED',
] as const;

export type ReportState = (typeof REPORT_STATES)[number];

export const CLOSED_REPORT_STATES = [
  'REJECTED',
  'DUPLICATE',
  'INFORMATIVE',
  'OUT_OF_SCOPE',
  'SPAM',
] as const;

export type ClosedReportState = (typeof CLOSED_REPORT_STATES)[number];

export const REWARD_STATES = ['PROPOSED', 'APPROVED', 'REJECTED', 'PAID'] as const;

export type RewardState = (typeof REWARD_STATES)[number];

export const PLATFORM_ROLES = [
  'researcher',
  'owner_admin',
  'program_manager',
  'triage_analyst',
  'reward_approver',
  'platform_operations',
] as const;

export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const MFA_REQUIRED_ROLES = [
  'owner_admin',
  'reward_approver',
  'platform_operations',
] as const;

export type MfaRequiredRole = (typeof MFA_REQUIRED_ROLES)[number];

export function roleRequiresMfa(role: PlatformRole): boolean {
  return (MFA_REQUIRED_ROLES as readonly string[]).includes(role);
}

export function nowUtcIso(date: Date = new Date()): string {
  return date.toISOString();
}

export * from './auth';
export * from './rbac';
export * from './profile';
export * from './programs';
