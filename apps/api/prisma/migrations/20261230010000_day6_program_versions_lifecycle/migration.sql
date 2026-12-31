-- Day 6: Immutable versioned scope & rules and program lifecycle fields

-- AlterTable
ALTER TABLE "programs"
ADD COLUMN "active_version_id" UUID,
ADD COLUMN "active_version_number" INTEGER,
ADD COLUMN "published_at" TIMESTAMPTZ(6),
ADD COLUMN "paused_at" TIMESTAMPTZ(6),
ADD COLUMN "closed_at" TIMESTAMPTZ(6),
ADD COLUMN "review_decision_reason" VARCHAR(500);

-- CreateTable
CREATE TABLE "program_versions" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "scope_summary" TEXT NOT NULL,
    "exclusions" TEXT NOT NULL,
    "rules" TEXT NOT NULL,
    "safe_harbor_text" TEXT NOT NULL,
    "reward_policy" TEXT NOT NULL,
    "scope_snapshot" JSONB NOT NULL,
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "program_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "program_versions_program_id_version_number_key" ON "program_versions"("program_id", "version_number");

-- CreateIndex
CREATE INDEX "program_versions_organization_id_program_id_version_number_idx" ON "program_versions"("organization_id", "program_id", "version_number");

-- AddForeignKey
ALTER TABLE "program_versions" ADD CONSTRAINT "program_versions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_versions" ADD CONSTRAINT "program_versions_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Enforce immutability of published/saved program versions at database level
CREATE OR REPLACE FUNCTION prevent_program_version_update()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'program_versions rows are immutable and cannot be updated';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "program_versions_immutable"
BEFORE UPDATE ON "program_versions"
FOR EACH ROW
EXECUTE FUNCTION prevent_program_version_update();
