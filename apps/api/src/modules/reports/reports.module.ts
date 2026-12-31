import { Module } from '@nestjs/common';

/**
 * Reports module boundary.
 * Owns: report creation, ownership, attachment metadata, status history.
 * Boundary: never serves quarantined files or bypasses triage policy.
 */
@Module({})
export class ReportsModule {}
