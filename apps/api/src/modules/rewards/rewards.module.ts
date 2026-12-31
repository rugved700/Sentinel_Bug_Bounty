import { Module } from '@nestjs/common';

/**
 * Rewards module boundary.
 * Owns: reward proposal, approval/rejection, payment-status tracking.
 * Boundary: does not hold, custody, or transfer funds in MVP.
 */
@Module({})
export class RewardsModule {}
