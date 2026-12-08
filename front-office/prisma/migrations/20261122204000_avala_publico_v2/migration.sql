-- CreateEnum
CREATE TYPE "OrgRole" AS ENUM ('OWNER', 'ADMIN', 'INSTRUCTOR', 'STUDENT');

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legalName" TEXT,
    "ruc" CHAR(11),
    "tagline" VARCHAR(90),
    "accentColor" TEXT NOT NULL DEFAULT '#2A2A28',
    "logoUrl" TEXT,
    "initials" VARCHAR(4),
    "city" VARCHAR(60),
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "foundedYear" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_members" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "OrgRole" NOT NULL DEFAULT 'STUDENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_signers" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "signatureKey" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "org_signers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificate_verifications" (
    "id" TEXT NOT NULL,
    "certificateId" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "country" VARCHAR(8),
    "referer" VARCHAR(255),

    CONSTRAINT "certificate_verifications_pkey" PRIMARY KEY ("id")
);

-- AlterTable: users
ALTER TABLE "users"
    ADD COLUMN "publicSlug" TEXT,
    ADD COLUMN "publicSlugUpdatedAt" TIMESTAMP(3),
    ADD COLUMN "publicHeadline" VARCHAR(80),
    ADD COLUMN "publicCity" VARCHAR(40),
    ADD COLUMN "publicEnabled" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "publicConsentAt" TIMESTAMP(3),
    ADD COLUMN "publicShowGrades" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "publicShowCity" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "publicIndexable" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "dniVerifiedAt" TIMESTAMP(3);

-- AlterTable: courses
ALTER TABLE "courses"
    ADD COLUMN "pricePen" DECIMAL(8,2),
    ADD COLUMN "modality" TEXT NOT NULL DEFAULT 'Asíncrono',
    ADD COLUMN "badge" TEXT,
    ADD COLUMN "organizationId" TEXT;

-- AlterTable: certificates
ALTER TABLE "certificates"
    ADD COLUMN "showRevokeReason" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "shownOnProfile" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "pdfKey" TEXT,
    ADD COLUMN "hours" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "grade" DECIMAL(4,2),
    ADD COLUMN "place" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "organization_members_organizationId_userId_key" ON "organization_members"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "certificate_verifications_certificateId_verifiedAt_idx" ON "certificate_verifications"("certificateId", "verifiedAt");

-- CreateIndex
CREATE UNIQUE INDEX "users_publicSlug_key" ON "users"("publicSlug");

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_signers" ADD CONSTRAINT "org_signers_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificate_verifications" ADD CONSTRAINT "certificate_verifications_certificateId_fkey" FOREIGN KEY ("certificateId") REFERENCES "certificates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
