export interface PublicResearcherProfileDto {
  handle: string;
  displayName: string;
  bio: string;
  websiteUrl: string | null;
  createdAt: string;
}

export interface PrivateResearcherProfileDto extends PublicResearcherProfileDto {
  id: string;
  userId: string;
  isPublic: boolean;
  legalName: string | null;
  countryCode: string | null;
  payoutContactEmail: string | null;
  taxResidenceNote: string | null;
  updatedAt: string;
}

export interface MyResearcherProfileResponse {
  profile: PrivateResearcherProfileDto | null;
}

export interface UpsertResearcherProfileRequest {
  handle: string;
  displayName: string;
  bio?: string;
  websiteUrl?: string | null;
  isPublic?: boolean;
  legalName?: string | null;
  countryCode?: string | null;
  payoutContactEmail?: string | null;
  taxResidenceNote?: string | null;
}
