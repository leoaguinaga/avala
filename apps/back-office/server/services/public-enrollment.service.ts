import "server-only";
import { db } from "@/server/db";
import { lookupDni } from "@/server/services/identity.service";
import { requestCourseEnrollmentV2 } from "@/server/services/enrollment.service";
import {
  generatePresignedUploadUrl,
  type PresignedUploadResponse,
} from "@/server/services/storage.service";

/**
 * Matrícula pedida desde el sitio público. Con DNI, el nombre del certificado sale de RENIEC
 * (consultado aquí, nunca en el navegador); si RENIEC no responde, se usa el nombre escrito.
 */
export async function requestPublicEnrollment(input: {
  courseId: string;
  groupId?: string | null;
  fullName: string;
  documentType: "DNI" | "CE";
  documentNumber: string;
  email: string;
  phone: string;
  acceptedTerms: boolean;
}) {
  let fullName = input.fullName;
  if (input.documentType === "DNI") {
    const id = await lookupDni(input.documentNumber);
    if (id.ok) fullName = id.identity.fullName;
  }
  return requestCourseEnrollmentV2({ ...input, fullName });
}

export type ReceiptUploadResult =
  { ok: true; upload: PresignedUploadResponse } | { ok: false; reason: "not_found" | "closed" };

/** URL firmada para subir el comprobante de una matrícula que aún lo admite (pendiente u observada). */
export async function createReceiptUploadUrl(
  accessToken: string,
  file: { mimeType: string; sizeBytes: number },
): Promise<ReceiptUploadResult> {
  const enrollment = await db.enrollment.findUnique({
    where: { accessToken: accessToken.trim() },
    select: { status: true },
  });
  if (!enrollment) return { ok: false, reason: "not_found" };
  if (enrollment.status !== "PENDING" && enrollment.status !== "OBSERVED") {
    return { ok: false, reason: "closed" };
  }
  const upload = await generatePresignedUploadUrl({ type: "receipt", ...file });
  return { ok: true, upload };
}
