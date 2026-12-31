import { Module } from '@nestjs/common';

/**
 * Notifications module boundary.
 * Owns: in-app/email preferences, templates, delivery attempts.
 * Boundary: jobs must be idempotent and leak no sensitive report data.
 */
@Module({})
export class NotificationsModule {}
