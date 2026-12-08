-- AlterEnum
ALTER TYPE "EnrollmentStatus" ADD VALUE IF NOT EXISTS 'OBSERVED';

-- AlterTable: organizations
ALTER TABLE "organizations"
    ADD COLUMN "yapeNumber" TEXT,
    ADD COLUMN "yapeHolder" TEXT,
    ADD COLUMN "plinNumber" TEXT,
    ADD COLUMN "bankName" TEXT,
    ADD COLUMN "bankAccount" TEXT,
    ADD COLUMN "bankCci" TEXT;

-- AlterTable: users
ALTER TABLE "users"
    ADD COLUMN "defaultOrganizationId" TEXT;

-- AlterTable: enrollments
ALTER TABLE "enrollments"
    ADD COLUMN "paymentMethod" TEXT,
    ADD COLUMN "paymentOperationCode" TEXT,
    ADD COLUMN "paymentReceiptUrl" TEXT,
    ADD COLUMN "paymentSubmittedAt" TIMESTAMP(3),
    ADD COLUMN "paymentAmountReceived" DECIMAL(8,2),
    ADD COLUMN "observedReason" TEXT,
    ADD COLUMN "reservedUntil" TIMESTAMP(3),
    ADD COLUMN "receiptNumber" TEXT,
    ADD COLUMN "accessToken" TEXT;

-- CreateTable: invitations
CREATE TABLE "invitations" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "documentNumber" TEXT,
    "role" "OrgRole" NOT NULL DEFAULT 'STUDENT',
    "organizationId" TEXT NOT NULL,
    "courseId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable: password_reset_tokens
CREATE TABLE "password_reset_tokens" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "enrollments_accessToken_key" ON "enrollments"("accessToken");

-- CreateIndex
CREATE UNIQUE INDEX "invitations_token_key" ON "invitations"("token");

-- CreateIndex
CREATE INDEX "invitations_email_idx" ON "invitations"("email");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_key" ON "password_reset_tokens"("token");

-- CreateIndex
CREATE INDEX "password_reset_tokens_userId_idx" ON "password_reset_tokens"("userId");

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
