import { ApiProperty } from '@nestjs/swagger';
import { OrganizationVerificationStatusDto } from '@sentinel/contracts';
import { ORGANIZATION_VERIFICATION_DECISIONS } from '@sentinel/domain';
import { IsIn } from 'class-validator';

export class AdminOrganizationVerificationDecisionDto {
  @ApiProperty({
    enum: ORGANIZATION_VERIFICATION_DECISIONS,
    example: 'VERIFIED',
  })
  @IsIn(ORGANIZATION_VERIFICATION_DECISIONS)
  decision!: OrganizationVerificationStatusDto;
}
