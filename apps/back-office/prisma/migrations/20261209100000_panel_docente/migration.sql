-- Plan 004 §4 · Panel docente: nombre de bloques, evaluaciones por bloque y examen, regla del
-- certificado, último acceso del alumno, grabaciones y respuesta a consultas.

-- CreateEnum
CREATE TYPE "BlockLabel" AS ENUM ('WEEK', 'UNIT', 'MODULE');

-- CreateEnum
CREATE TYPE "AssessmentKind" AS ENUM ('EXAM', 'QUIZ', 'TASK');

-- AlterEnum
ALTER TYPE "LessonKind" ADD VALUE 'RECORDING';

-- AlterTable
ALTER TABLE "assessments" ADD COLUMN     "cooldownHours" INTEGER,
ADD COLUMN     "dueDays" INTEGER,
ADD COLUMN     "kind" "AssessmentKind" NOT NULL DEFAULT 'TASK',
ADD COLUMN     "maxAttempts" INTEGER,
ADD COLUMN     "moduleId" TEXT,
ADD COLUMN     "questionsPerAttempt" INTEGER,
ADD COLUMN     "required" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "timeLimitMin" INTEGER;

-- AlterTable
ALTER TABLE "courses" ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "blockLabel" "BlockLabel" NOT NULL DEFAULT 'WEEK',
ADD COLUMN     "certRequireExam" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "certRequireLessons" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "certRequireQuizzes" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "certRequireTasks" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "enrollments" ADD COLUMN     "lastAccessAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "tickets" ADD COLUMN     "answer" TEXT,
ADD COLUMN     "answeredAt" TIMESTAMP(3),
ADD COLUMN     "answeredById" TEXT;

-- AddForeignKey
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_answeredById_fkey" FOREIGN KEY ("answeredById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

