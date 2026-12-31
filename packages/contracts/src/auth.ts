export const SESSION_COOKIE_NAME = 'sentinel_session' as const;
export const CSRF_COOKIE_NAME = 'sentinel_csrf' as const;
export const CSRF_HEADER_NAME = 'x-csrf-token' as const;
export const ADMIN_REASON_HEADER_NAME = 'x-admin-reason' as const;

export type AccountStatus = 'ACTIVE' | 'SUSPENDED';
export type AuthTokenPurpose = 'EMAIL_VERIFICATION' | 'PASSWORD_RESET';

export interface AuthenticatedUserDto {
  id: string;
  email: string;
  status: AccountStatus;
  emailVerifiedAt: string;
  createdAt: string;
  mfaEnabled: boolean;
  mfaVerifiedInSession: boolean;
  isPlatformOperations: boolean;
}

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface MessageResponse {
  message: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface VerifyEmailResponse {
  verified: true;
  message: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: AuthenticatedUserDto;
  csrfToken: string;
}

export interface MeResponse {
  user: AuthenticatedUserDto;
}

export interface CsrfTokenResponse {
  csrfToken: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}
