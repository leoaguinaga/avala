-- Plan 004 · Panel de organización y panel docente.
-- §1 El permiso sale de OrganizationMember.role: se retira users.role y todo curso tiene organización.
-- §2 Ayuda por organización con categoría, recibo interno correlativo y WhatsApp de pagos.

-- CreateEnum
CREATE TYPE "TicketCategory" AS ENUM ('CONTENT', 'PAYMENT', 'CERTIFICATE', 'OTHER');

-- Cursos: la organización es obligatoria y el curso se borra con ella.
ALTER TABLE "courses" DROP CONSTRAINT "courses_organizationId_fkey";
ALTER TABLE "courses" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "courses" ADD CONSTRAINT "courses_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Organización: recibo interno y WhatsApp de pagos.
ALTER TABLE "organizations" ADD COLUMN "nextReceiptNumber" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "paymentsWhatsapp" TEXT,
ADD COLUMN "receiptSeries" VARCHAR(8) NOT NULL DEFAULT 'R001';

-- Tickets: organización, curso y categoría cerrada (se conservan las categorías anteriores).
ALTER TABLE "tickets" ADD COLUMN "courseId" TEXT,
ADD COLUMN "organizationId" TEXT,
ADD COLUMN "categoryNew" "TicketCategory" NOT NULL DEFAULT 'OTHER';

UPDATE "tickets" SET "categoryNew" = CASE
  WHEN "category" ILIKE '%certific%' THEN 'CERTIFICATE'::"TicketCategory"
  WHEN "category" ILIKE '%pago%' OR "category" ILIKE '%matr%' THEN 'PAYMENT'::"TicketCategory"
  WHEN "category" ILIKE '%aula%' OR "category" ILIKE '%docente%' OR "category" ILIKE '%tutor%' THEN 'CONTENT'::"TicketCategory"
  ELSE 'OTHER'::"TicketCategory"
END;

ALTER TABLE "tickets" DROP COLUMN "category";
ALTER TABLE "tickets" RENAME COLUMN "categoryNew" TO "category";

CREATE INDEX "tickets_organizationId_status_idx" ON "tickets"("organizationId", "status");
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Usuarios: el rol de la cuenta desaparece.
ALTER TABLE "users" DROP COLUMN "role";
DROP TYPE "Role";
