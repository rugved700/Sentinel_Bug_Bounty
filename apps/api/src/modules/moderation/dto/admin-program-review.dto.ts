import { ApiProperty } from '@nestjs/swagger';
import { AdminProgramReviewDecisionDto as AdminProgramReviewDecisionType } from '@sentinel/contracts';
import { ADMIN_PROGRAM_REVIEW_DECISIONS } from '@sentinel/domain';
import { IsIn } from 'class-validator';

export class AdminProgramReviewDecisionDto {
  @ApiProperty({
    enum: ADMIN_PROGRAM_REVIEW_DECISIONS,
    example: 'APPROVE_PUBLISH',
  })
  @IsIn(ADMIN_PROGRAM_REVIEW_DECISIONS)
  decision!: AdminProgramReviewDecisionType;
}
