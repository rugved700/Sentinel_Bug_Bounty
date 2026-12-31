import {
  AdminAssetVerificationDecisionDto,
  AssetVerificationStatusDto,
  ProgramAssetDto,
} from '@sentinel/contracts';

export const ASSET_VERIFICATION_ADMIN_PORT = Symbol('ASSET_VERIFICATION_ADMIN_PORT');

/**
 * Exported interface allowing ModerationModule to review manual asset verifications
 * without importing ProgramsModule's private repository.
 */
export interface AssetVerificationAdminPort {
  listAssetsForAdmin(
    status?: AssetVerificationStatusDto,
    limit?: number,
  ): Promise<ProgramAssetDto[]>;
  applyAdminAssetDecision(input: {
    assetId: string;
    decision: AdminAssetVerificationDecisionDto;
    reviewerUserId: string;
    reason: string;
  }): Promise<{
    previousStatus: AssetVerificationStatusDto;
    asset: ProgramAssetDto;
  } | null>;
}
