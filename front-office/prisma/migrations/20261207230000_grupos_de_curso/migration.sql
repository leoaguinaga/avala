-- AlterTable
ALTER TABLE "enrollments" ADD COLUMN     "groupId" TEXT;

-- CreateTable
CREATE TABLE "course_groups" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "scheduleLabel" VARCHAR(80),
    "enrollmentClosesAt" TIMESTAMP(3),
    "seats" INTEGER,
    "pricePen" DECIMAL(8,2),
    "modality" TEXT,
    "location" VARCHAR(120),
    "published" BOOLEAN NOT NULL DEFAULT false,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "courseId" TEXT NOT NULL,
    "instructorId" TEXT,

    CONSTRAINT "course_groups_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "course_groups_courseId_startsAt_idx" ON "course_groups"("courseId", "startsAt");

-- CreateIndex
CREATE INDEX "enrollments_groupId_idx" ON "enrollments"("groupId");

-- AddForeignKey
ALTER TABLE "course_groups" ADD CONSTRAINT "course_groups_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_groups" ADD CONSTRAINT "course_groups_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "course_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

