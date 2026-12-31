export interface MfaEnrollResponse {
  secretBase32: string;
  otpauthUri: string;
}

export interface MfaCodeRequest {
  code: string;
}

export interface MfaStatusResponse {
  mfaEnabled: boolean;
  mfaVerifiedInSession: boolean;
  message: string;
}
