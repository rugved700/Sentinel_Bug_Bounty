export type ProgramVisibilityDto = 'PUBLIC' | 'PRIVATE';

export type ProgramStatusDto = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'PAUSED' | 'CLOSED';

export type AssetTypeDto = 'DOMAIN' | 'WEB_APP' | 'API' | 'MOBILE_APP' | 'OTHER';

export type AssetVerificationMethodDto = 'DNS_TXT' | 'HTTP_FILE' | 'MANUAL_REVIEW';

export type AssetVerificationStatusDto =
  | 'UNVERIFIED'
  | 'PENDING_MANUAL_REVIEW'
  | 'VERIFIED'
  | 'FAILED'
  | 'REVOKED';

export type AdminAssetVerificationDecisionDto = 'VERIFIED' | 'FAILED' | 'REVOKED';

export type AdminProgramReviewDecisionDto = 'APPROVE_PUBLISH' | 'REJECT_TO_DRAFT';

export interface ScopeRuleItemDto {
  assetId: string;
  assetType: AssetTypeDto;
  identifier: string;
  inScope: boolean;
  notes: string;
}

export interface ProgramVersionDto {
  id: string;
  organizationId: string;
  programId: string;
  versionNumber: number;
  scopeSummary: string;
  exclusions: string;
  rules: string;
  safeHarborText: string;
  rewardPolicy: string;
  scopeSnapshot: ScopeRuleItemDto[];
  createdByUserId: string;
  createdAt: string;
}

export interface ProgramDto {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  summary: string;
  visibility: ProgramVisibilityDto;
  status: ProgramStatusDto;
  activeVersionId: string | null;
  activeVersionNumber: number | null;
  publishedAt: string | null;
  pausedAt: string | null;
  closedAt: string | null;
  reviewDecisionReason: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProgramAssetDto {
  id: string;
  organizationId: string;
  programId: string;
  assetType: AssetTypeDto;
  identifier: string;
  inScope: boolean;
  notes: string;
  verificationStatus: AssetVerificationStatusDto;
  verificationMethod: AssetVerificationMethodDto | null;
  verificationToken: string;
  dnsTxtHost: string | null;
  httpVerificationUrl: string | null;
  verificationProofNote: string | null;
  verifiedAt: string | null;
  verificationDecisionReason: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssetVerificationAttemptDto {
  id: string;
  organizationId: string;
  assetId: string;
  method: AssetVerificationMethodDto;
  status: AssetVerificationStatusDto;
  detail: string;
  checkedByUserId: string;
  createdAt: string;
}

export interface ProgramPublishReadinessDto {
  programId: string;
  publishable: boolean;
  unverifiedInScopeAssetIds: string[];
  reasons: string[];
}

export interface CreateProgramDraftRequest {
  name: string;
  slug: string;
  summary?: string;
  visibility?: ProgramVisibilityDto;
}

export interface UpdateProgramDraftRequest {
  name?: string;
  summary?: string;
  visibility?: ProgramVisibilityDto;
}

export interface AddProgramAssetRequest {
  assetType: AssetTypeDto;
  identifier: string;
  inScope?: boolean;
  notes?: string;
}

export interface StartAssetVerificationRequest {
  method: AssetVerificationMethodDto;
  proofNote?: string;
}

export interface AssetVerificationResultResponse {
  asset: ProgramAssetDto;
  attempt: AssetVerificationAttemptDto;
}

export interface AdminAssetVerificationDecisionRequest {
  decision: AdminAssetVerificationDecisionDto;
}

export interface AdminAssetListResponse {
  items: ProgramAssetDto[];
}

export interface CreateProgramVersionRequest {
  scopeSummary: string;
  exclusions: string;
  rules: string;
  safeHarborText: string;
  rewardPolicy: string;
}

export interface AdminProgramReviewDecisionRequest {
  decision: AdminProgramReviewDecisionDto;
}

export interface AdminProgramListResponse {
  items: ProgramDto[];
}
