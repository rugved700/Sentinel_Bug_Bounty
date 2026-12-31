import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  DuplicateHandleError,
  ResearcherProfileRecord,
  ResearcherProfileRepository,
  UpsertResearcherProfileInput,
} from './researcher-profile.repository';

@Injectable()
export class InMemoryResearcherProfileRepository implements ResearcherProfileRepository {
  private readonly profilesByUserId = new Map<string, ResearcherProfileRecord>();

  async findByUserId(userId: string): Promise<ResearcherProfileRecord | null> {
    const record = this.profilesByUserId.get(userId);
    return record ? { ...record } : null;
  }

  async findPublicByHandle(handle: string): Promise<ResearcherProfileRecord | null> {
    for (const record of this.profilesByUserId.values()) {
      if (record.handle === handle && record.isPublic) {
        return { ...record };
      }
    }
    return null;
  }

  async upsertByUserId(input: UpsertResearcherProfileInput): Promise<ResearcherProfileRecord> {
    for (const record of this.profilesByUserId.values()) {
      if (record.handle === input.handle && record.userId !== input.userId) {
        throw new DuplicateHandleError();
      }
    }

    const existing = this.profilesByUserId.get(input.userId);
    if (existing) {
      existing.handle = input.handle;
      existing.displayName = input.displayName;
      existing.bio = input.bio;
      existing.websiteUrl = input.websiteUrl;
      existing.isPublic = input.isPublic;
      existing.legalName = input.legalName;
      existing.countryCode = input.countryCode;
      existing.payoutContactEmail = input.payoutContactEmail;
      existing.taxResidenceNote = input.taxResidenceNote;
      existing.updatedAt = input.now;
      return { ...existing };
    }

    const created: ResearcherProfileRecord = {
      id: randomUUID(),
      userId: input.userId,
      handle: input.handle,
      displayName: input.displayName,
      bio: input.bio,
      websiteUrl: input.websiteUrl,
      isPublic: input.isPublic,
      legalName: input.legalName,
      countryCode: input.countryCode,
      payoutContactEmail: input.payoutContactEmail,
      taxResidenceNote: input.taxResidenceNote,
      createdAt: input.now,
      updatedAt: input.now,
    };
    this.profilesByUserId.set(input.userId, created);
    return { ...created };
  }
}
