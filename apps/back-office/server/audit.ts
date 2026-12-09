import "server-only";

import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { log } from "@/server/log";

/**
 * Auditoría (regla R6): quién hizo qué, sobre qué y en qué organización. Toda escritura sensible
 * pasa por aquí para que el registro tenga siempre la misma forma.
 *
 * - `organizationId` permite listar el historial de una organización sin cruzar tablas.
 * - `metadata` lleva lo necesario para entender el cambio (antes/después, ids, títulos). Nada de
 *   contraseñas, tokens ni documentos completos.
 * - Dentro de una transacción, pasa `tx`: el registro se confirma o se descarta con el cambio.
 */

export type AuditTargetType =
  | "Organization"
  | "OrganizationMember"
  | "Course"
  | "Module"
  | "Lesson"
  | "Assessment"
  | "Enrollment"
  | "Submission"
  | "Certificate"
  | "User"
  | "Session";

export interface AuditEntry {
  actorId: string;
  action: string;
  target: { type: AuditTargetType; id: string };
  organizationId?: string | null;
  metadata?: Record<string, unknown>;
}

type AuditClient = Pick<Prisma.TransactionClient, "auditLog">;

/** Quita `undefined` y convierte fechas: `metadata` es JSON. */
function toJson(metadata: Record<string, unknown> | undefined): Prisma.InputJsonValue | undefined {
  if (!metadata) return undefined;
  return JSON.parse(JSON.stringify(metadata)) as Prisma.InputJsonValue;
}

/** Registra la acción. Si falla, el error sube: una acción sensible sin rastro no se da por hecha. */
export async function recordAudit(entry: AuditEntry, client: AuditClient = db) {
  return client.auditLog.create({
    data: {
      actorId: entry.actorId,
      action: entry.action,
      targetType: entry.target.type,
      targetId: entry.target.id,
      organizationId: entry.organizationId ?? null,
      metadata: toJson(entry.metadata),
    },
  });
}

/**
 * Para acciones que ya ocurrieron fuera de una transacción (p. ej. tras enviar un correo): si el
 * registro falla, no se revierte lo hecho; queda en el log para reponerlo.
 */
export async function recordAuditSafe(entry: AuditEntry, client: AuditClient = db) {
  try {
    await recordAudit(entry, client);
  } catch (err) {
    log.error("auditoría", `No se pudo registrar ${entry.action}`, err, {
      target: `${entry.target.type}:${entry.target.id}`,
      actorId: entry.actorId,
    });
  }
}
