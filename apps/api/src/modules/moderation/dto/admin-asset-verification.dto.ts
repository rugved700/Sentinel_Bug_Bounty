import { ApiProperty } from '@nestjs/swagger';
import { AdminAssetVerificationDecisionDto as AdminAssetDecisionType } from '@sentinel/contracts';
import { ADMIN_ASSET_VERIFICATION_DECISIONS } from '@sentinel/domain';
import { IsIn } from 'class-validator';

export class AdminAssetVerificationDecisionDto {
  @ApiProperty({
    enum: ADMIN_ASSET_VERIFICATION_DECISIONS,
    example: 'VERIFIED',
  })
  @IsIn(ADMIN_ASSET_VERIFICATION_DECISIONS)
  decision!: AdminAssetDecisionType;
}
