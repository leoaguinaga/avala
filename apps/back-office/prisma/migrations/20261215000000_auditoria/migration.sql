-- Auditoría por organización: cada registro sabe en qué organización ocurrió, y el historial se
-- consulta por organización, por objeto (certificado, matrícula…) o por autor sin recorrer la tabla.
ALTER TABLE "audit_logs" ADD COLUMN "organizationId" TEXT;

ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "audit_logs_organizationId_createdAt_idx" ON "audit_logs"("organizationId", "createdAt");
CREATE INDEX "audit_logs_targetType_targetId_idx" ON "audit_logs"("targetType", "targetId");
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs"("actorId", "createdAt");
