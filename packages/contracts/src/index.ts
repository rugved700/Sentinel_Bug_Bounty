export const API_V1_PREFIX = 'api/v1' as const;

export const PORTAL_ROUTES = {
  public: '/',
  auth: '/auth',
  researcher: '/researcher',
  organization: '/organization',
  admin: '/admin',
} as const;

export const DOMAIN_MODULES = [
  'identity-access',
  'organizations-tenancy',
  'researcher-profiles',
  'programs',
  'reports',
  'triage',
  'rewards',
  'notifications',
  'moderation',
  'audit',
] as const;

export type DomainModuleName = (typeof DOMAIN_MODULES)[number];

export interface HealthStatusResponse {
  status: 'ok' | 'degraded';
  service: 'sentinel-api' | 'sentinel-worker';
  apiVersion: 'v1';
  timestampUtc: string;
  modules: readonly DomainModuleName[];
}

export * from './auth';
export * from './mfa';
export * from './organizations';
export * from './profiles';
export * from './programs';
export * from './audit';
