import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MyResearcherProfileResponse,
  PrivateResearcherProfileDto,
  PublicResearcherProfileDto,
  UpsertResearcherProfileRequest,
} from '@sentinel/contracts';
import {
  containsUnsafeControlChars,
  isValidCountryCode,
  isValidEmailFormat,
  isValidResearcherHandle,
  isValidSafeHttpsUrl,
  normalizeCountryCode,
  normalizeEmail,
  normalizeResearcherHandle,
  nowUtcIso,
} from '@sentinel/domain';
import { AUDIT_WRITER_PORT, AuditWriterPort } from '../../audit/ports/audit.port';
import { AuthContext } from '../../identity-access/auth-context';
import {
  DuplicateHandleError,
  RESEARCHER_PROFILE_REPOSITORY,
  ResearcherProfileRecord,
  ResearcherProfileRepository,
} from '../repositories/researcher-profile.repository';

function toPublicProfileDto(record: ResearcherProfileRecord): PublicResearcherProfileDto {
  // Explicit allowlist mapping so private identity fields can never leak
  return {
    handle: record.handle,
    displayName: record.displayName,
    bio: record.bio,
    websiteUrl: record.websiteUrl,
    createdAt: nowUtcIso(record.createdAt),
  };
}

function toPrivateProfileDto(record: ResearcherProfileRecord): PrivateResearcherProfileDto {
  return {
    ...toPublicProfileDto(record),
    id: record.id,
    userId: record.userId,
    isPublic: record.isPublic,
    legalName: record.legalName,
    countryCode: record.countryCode,
    payoutContactEmail: record.payoutContactEmail,
    taxResidenceNote: record.taxResidenceNote,
    updatedAt: nowUtcIso(record.updatedAt),
  };
}

@Injectable()
export class ResearcherProfilesService {
  constructor(
    @Inject(RESEARCHER_PROFILE_REPOSITORY)
    private readonly profileRepository: ResearcherProfileRepository,
    @Inject(AUDIT_WRITER_PORT) private readonly auditWriter: AuditWriterPort,
  ) {}

  async getMyProfile(userId: string): Promise<MyResearcherProfileResponse> {
    const profile = await this.profileRepository.findByUserId(userId);
    return { profile: profile ? toPrivateProfileDto(profile) : null };
  }

  async upsertMyProfile(
    auth: AuthContext,
    input: UpsertResearcherProfileRequest,
  ): Promise<PrivateResearcherProfileDto> {
    const handle = normalizeResearcherHandle(input.handle);
    if (!isValidResearcherHandle(handle)) {
      throw new BadRequestException(
        'Handle must be 3–40 lowercase letters, numbers, hyphens, or underscores and not reserved.',
      );
    }

    const displayName = input.displayName.trim();
    if (displayName.length < 2 || displayName.length > 80) {
      throw new BadRequestException('Display name must be 2–80 characters.');
    }
    if (containsUnsafeControlChars(displayName, false)) {
      throw new BadRequestException('Display name contains invalid control characters.');
    }

    const bio = (input.bio ?? '').trim();
    if (bio.length > 500) {
      throw new BadRequestException('Bio must be 500 characters or fewer.');
    }
    if (containsUnsafeControlChars(bio, true)) {
      throw new BadRequestException('Bio contains invalid control characters.');
    }

    let websiteUrl: string | null = null;
    if (input.websiteUrl !== undefined && input.websiteUrl !== null && input.websiteUrl !== '') {
      const trimmedUrl = input.websiteUrl.trim();
      if (!isValidSafeHttpsUrl(trimmedUrl)) {
        throw new BadRequestException('Website URL must be a valid https:// URL without credentials.');
      }
      websiteUrl = trimmedUrl;
    }

    let countryCode: string | null = null;
    if (input.countryCode !== undefined && input.countryCode !== null && input.countryCode !== '') {
      const normalizedCountry = normalizeCountryCode(input.countryCode);
      if (!isValidCountryCode(normalizedCountry)) {
        throw new BadRequestException('Country code must be a 2-letter ISO code (e.g., IN, US).');
      }
      countryCode = normalizedCountry;
    }

    let payoutContactEmail: string | null = null;
    if (
      input.payoutContactEmail !== undefined &&
      input.payoutContactEmail !== null &&
      input.payoutContactEmail !== ''
    ) {
      const normalizedEmail = normalizeEmail(input.payoutContactEmail);
      if (!isValidEmailFormat(normalizedEmail)) {
        throw new BadRequestException('Please provide a valid payout contact email address.');
      }
      payoutContactEmail = normalizedEmail;
    }

    const legalName = input.legalName?.trim() || null;
    if (legalName && legalName.length > 120) {
      throw new BadRequestException('Legal name must be 120 characters or fewer.');
    }
    if (legalName && containsUnsafeControlChars(legalName, false)) {
      throw new BadRequestException('Legal name contains invalid control characters.');
    }

    const taxResidenceNote = input.taxResidenceNote?.trim() || null;
    if (taxResidenceNote && taxResidenceNote.length > 255) {
      throw new BadRequestException('Tax residence note must be 255 characters or fewer.');
    }
    if (taxResidenceNote && containsUnsafeControlChars(taxResidenceNote, false)) {
      throw new BadRequestException('Tax residence note contains invalid control characters.');
    }

    const isPublic = input.isPublic ?? true;

    let saved: ResearcherProfileRecord;
    try {
      saved = await this.profileRepository.upsertByUserId({
        userId: auth.user.id,
        handle,
        displayName,
        bio,
        websiteUrl,
        isPublic,
        legalName,
        countryCode,
        payoutContactEmail,
        taxResidenceNote,
        now: new Date(),
      });
    } catch (error: unknown) {
      if (error instanceof DuplicateHandleError) {
        throw new ConflictException('Researcher handle is already in use.');
      }
      throw error;
    }

    await this.auditWriter.record({
      actorUserId: auth.user.id,
      actorRole: auth.user.isPlatformOperations ? 'platform_operations' : 'researcher',
      action: 'researcher.profile.upserted',
      targetType: 'researcher_profile',
      targetId: saved.id,
      metadata: { handle: saved.handle, isPublic: saved.isPublic },
    });

    return toPrivateProfileDto(saved);
  }

  async getPublicProfileByHandle(rawHandle: string): Promise<PublicResearcherProfileDto> {
    const handle = normalizeResearcherHandle(rawHandle);
    if (!isValidResearcherHandle(handle)) {
      throw new NotFoundException('Researcher profile not found.');
    }
    const profile = await this.profileRepository.findPublicByHandle(handle);
    if (!profile) {
      // Identical 404 whether missing or private
      throw new NotFoundException('Researcher profile not found.');
    }
    return toPublicProfileDto(profile);
  }
}
