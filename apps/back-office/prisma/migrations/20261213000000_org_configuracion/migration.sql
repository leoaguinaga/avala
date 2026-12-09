-- Configuración de la organización (plan 004 · P9g, P9p): sede y titular de Plin.
ALTER TABLE "organizations" ADD COLUMN "address" VARCHAR(160);
ALTER TABLE "organizations" ADD COLUMN "plinHolder" TEXT;
