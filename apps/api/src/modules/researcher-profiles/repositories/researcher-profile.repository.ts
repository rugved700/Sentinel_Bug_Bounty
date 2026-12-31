export const RESEARCHER_PROFILE_REPOSITORY = Symbol('RESEARCHER_PROFILE_REPOSITORY');

export class DuplicateHandleError extends Error {
  constructor() {
    super('Researcher handle is already in use.');
    this.name = 'DuplicateHandleError';
  }
}

export interface ResearcherProfileRecord {
  id: string;
  userId: string;
  handle: string;
  displayName: string;
  bio: string;
  websiteUrl: string | null;
  isPublic: boolean;
  legalName: string | null;
  countryCode: string | null;
  payoutContactEmail: string | null;
  taxResidenceNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpsertResearcherProfileInput {
  userId: string;
  handle: string;
  displayName: string;
  bio: string;
  websiteUrl: string | null;
  isPublic: boolean;
  legalName: string | null;
  countryCode: string | null;
  payoutContactEmail: string | null;
  taxResidenceNote: string | null;
  now: Date;
}

export interface ResearcherProfileRepository {
  findByUserId(userId: string): Promise<ResearcherProfileRecord | null>;
  findPublicByHandle(handle: string): Promise<ResearcherProfileRecord | null>;
  upsertByUserId(input: UpsertResearcherProfileInput): Promise<ResearcherProfileRecord>;
}
