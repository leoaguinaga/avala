-- Aula del alumno (plan 005): preferencias de avisos del modal Cuenta.
ALTER TABLE "users" ADD COLUMN "notifyEmail" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "users" ADD COLUMN "notifyWhatsapp" BOOLEAN NOT NULL DEFAULT true;
