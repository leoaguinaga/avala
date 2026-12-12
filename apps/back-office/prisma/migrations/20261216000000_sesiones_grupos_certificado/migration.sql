-- Plan 006 (sesiones dentro del bloque), D2 (clases en vivo por grupo), P6 (grupo de la invitación) y
-- P3c/P3i (regla y firmantes del certificado, cupos por defecto). Solo agrega columnas y tablas.
-- AlterTable
ALTER TABLE "assessments" ADD COLUMN     "sessionId" TEXT;

-- AlterTable
ALTER TABLE "courses" ADD COLUMN     "certAutoIssue" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "certMinGrade" INTEGER NOT NULL DEFAULT 14,
ADD COLUMN     "certSignerIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "certValidityMonths" INTEGER DEFAULT 24,
ADD COLUMN     "defaultSeats" INTEGER;

-- AlterTable
ALTER TABLE "invitations" ADD COLUMN     "groupId" TEXT;

-- AlterTable
ALTER TABLE "lessons" ADD COLUMN     "sessionId" TEXT;

-- CreateTable
CREATE TABLE "block_sessions" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "moduleId" TEXT NOT NULL,

    CONSTRAINT "block_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "group_live_classes" (
    "id" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "durationMin" INTEGER NOT NULL DEFAULT 90,
    "url" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "groupId" TEXT NOT NULL,
    "moduleId" TEXT,

    CONSTRAINT "group_live_classes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "block_sessions_moduleId_order_idx" ON "block_sessions"("moduleId", "order");

-- CreateIndex
CREATE INDEX "group_live_classes_groupId_startsAt_idx" ON "group_live_classes"("groupId", "startsAt");

-- AddForeignKey
ALTER TABLE "block_sessions" ADD CONSTRAINT "block_sessions_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_live_classes" ADD CONSTRAINT "group_live_classes_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "course_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_live_classes" ADD CONSTRAINT "group_live_classes_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "block_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "block_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "course_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

