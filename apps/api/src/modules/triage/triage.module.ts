import { Module } from '@nestjs/common';

/**
 * Triage module boundary.
 * Owns: assignment, public comments, internal notes, state transitions, CVSS 4.0.
 * Boundary: does not implicitly modify reward status.
 */
@Module({})
export class TriageModule {}
