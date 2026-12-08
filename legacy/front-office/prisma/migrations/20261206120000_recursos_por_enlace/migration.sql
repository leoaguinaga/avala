-- Recursos por enlace: cada lección pasa a ser un recurso externo tipado.
-- La columna "videoUrl" se conserva (el campo Prisma ahora se llama `url`).

-- CreateEnum
CREATE TYPE "LessonKind" AS ENUM ('VIDEO', 'DOCUMENT', 'LINK', 'LIVE');

-- AlterTable
ALTER TABLE "lessons"
    ADD COLUMN "kind" "LessonKind" NOT NULL DEFAULT 'VIDEO',
    ADD COLUMN "description" TEXT,
    ADD COLUMN "startsAt" TIMESTAMP(3);
