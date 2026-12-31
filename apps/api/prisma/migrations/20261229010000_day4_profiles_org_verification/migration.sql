-- Day 4: Researcher profiles (separated public/private fields) and organization verification proof fields

-- AlterTable
ALTER TABLE "organizations"
ADD COLUMN "verification_contact_email" VARCHAR(320),
ADD COLUMN "verification_proof_note" VARCHAR(500),
ADD COLUMN "verified_at" TIMESTAMPTZ(6),
ADD COLUMN "verified_by_user_id" UUID,
ADD COLUMN "verification_decision_reason" VARCHAR(500);

-- CreateTable
CREATE TABLE "researcher_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "handle" VARCHAR(40) NOT NULL,
    "display_name" VARCHAR(80) NOT NULL,
    "bio" VARCHAR(500) NOT NULL DEFAULT '',
    "website_url" VARCHAR(255),
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "legal_name" VARCHAR(120),
    "country_code" CHAR(2),
    "payout_contact_email" VARCHAR(320),
    "tax_residence_note" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "researcher_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "researcher_profiles_user_id_key" ON "researcher_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "researcher_profiles_handle_key" ON "researcher_profiles"("handle");

-- CreateIndex
CREATE INDEX "researcher_profiles_is_public_handle_idx" ON "researcher_profiles"("is_public", "handle");

-- AddForeignKey
ALTER TABLE "researcher_profiles"
ADD CONSTRAINT "researcher_profiles_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
