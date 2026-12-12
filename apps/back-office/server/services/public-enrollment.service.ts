import "server-only";
import { db } from "@/server/db";
import {
  generatePresignedUploadUrl,
  type PresignedUploadResponse,
} from "@/server/services/storage.service";

export type ReceiptUploadResult =
  | { ok: true; upload: Omit<PresignedUploadResponse, "publicUrl"> }
  | { ok: false; reason: "not_found" | "closed" };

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
  const { uploadUrl, fileKey, expiresInSeconds } = await generatePresignedUploadUrl({
    type: "receipt",
    ...file,
  });
  return { ok: true, upload: { uploadUrl, fileKey, expiresInSeconds } };
}
