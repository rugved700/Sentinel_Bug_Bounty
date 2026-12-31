-- Day 5: Program drafts, program assets, and asset verification history

-- CreateEnum
CREATE TYPE "program_visibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- CreateEnum
CREATE TYPE "program_status" AS ENUM ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'PAUSED', 'CLOSED');

-- CreateEnum
CREATE TYPE "asset_type" AS ENUM ('DOMAIN', 'WEB_APP', 'API', 'MOBILE_APP', 'OTHER');

-- CreateEnum
CREATE TYPE "asset_verification_method" AS ENUM ('DNS_TXT', 'HTTP_FILE', 'MANUAL_REVIEW');

-- CreateEnum
CREATE TYPE "asset_verification_status" AS ENUM ('UNVERIFIED', 'PENDING_MANUAL_REVIEW', 'VERIFIED', 'FAILED', 'REVOKED');

-- CreateTable
CREATE TABLE "programs" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(63) NOT NULL,
    "summary" VARCHAR(500) NOT NULL DEFAULT '',
    "visibility" "program_visibility" NOT NULL DEFAULT 'PRIVATE',
    "status" "program_status" NOT NULL DEFAULT 'DRAFT',
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "programs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_assets" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "asset_type" "asset_type" NOT NULL,
    "identifier" VARCHAR(253) NOT NULL,
    "in_scope" BOOLEAN NOT NULL DEFAULT true,
    "notes" VARCHAR(500) NOT NULL DEFAULT '',
    "verification_status" "asset_verification_status" NOT NULL DEFAULT 'UNVERIFIED',
    "verification_method" "asset_verification_method",
    "verification_token" VARCHAR(120) NOT NULL,
    "verification_proof_note" VARCHAR(500),
    "verified_at" TIMESTAMPTZ(6),
    "verified_by_user_id" UUID,
    "verification_decision_reason" VARCHAR(500),
    "last_checked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "program_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_verifications" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "method" "asset_verification_method" NOT NULL,
    "status" "asset_verification_status" NOT NULL,
    "challenge_token" VARCHAR(120) NOT NULL,
    "detail" VARCHAR(500) NOT NULL DEFAULT '',
    "checked_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "programs_slug_key" ON "programs"("slug");

-- CreateIndex
CREATE INDEX "programs_organization_id_status_idx" ON "programs"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "program_assets_program_id_asset_type_identifier_key" ON "program_assets"("program_id", "asset_type", "identifier");

-- CreateIndex
CREATE INDEX "program_assets_organization_id_program_id_idx" ON "program_assets"("organization_id", "program_id");

-- CreateIndex
CREATE INDEX "program_assets_verification_status_idx" ON "program_assets"("verification_status");

-- CreateIndex
CREATE INDEX "asset_verifications_asset_id_created_at_idx" ON "asset_verifications"("asset_id", "created_at");

-- CreateIndex
CREATE INDEX "asset_verifications_organization_id_created_at_idx" ON "asset_verifications"("organization_id", "created_at");

-- AddForeignKey
ALTER TABLE "programs" ADD CONSTRAINT "programs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_assets" ADD CONSTRAINT "program_assets_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_assets" ADD CONSTRAINT "program_assets_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_verifications" ADD CONSTRAINT "asset_verifications_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_verifications" ADD CONSTRAINT "asset_verifications_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "program_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
