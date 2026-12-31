import {
  AdminProgramReviewDecisionDto,
  ProgramDto,
  ProgramStatusDto,
} from '@sentinel/contracts';

export const PROGRAM_REVIEW_ADMIN_PORT = Symbol('PROGRAM_REVIEW_ADMIN_PORT');

/**
 * Exported interface allowing ModerationModule to review and approve/reject public programs
 * without importing ProgramsModule's private repository.
 */
export interface ProgramReviewAdminPort {
  listProgramsForAdmin(status?: ProgramStatusDto, limit?: number): Promise<ProgramDto[]>;
  applyAdminProgramReview(input: {
    programId: string;
    decision: AdminProgramReviewDecisionDto;
    reviewerUserId: string;
    reason: string;
  }): Promise<{
    previousStatus: ProgramStatusDto;
    program: ProgramDto;
  } | null>;
}
