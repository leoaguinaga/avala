import { enrollmentToken, receiptUploadBody, receiptUploadResponse } from "@avala/contracts";
import { limit, requireService } from "@/server/api/client";
import {
  ApiError,
  businessError,
  notFound,
  ok,
  parse,
  readBody,
  route,
} from "@/server/api/respond";
import { createReceiptUploadUrl } from "@/server/services/public-enrollment.service";

type Ctx = { params: Promise<{ token: string }> };

/** URL firmada para que el navegador suba la foto del comprobante directo al almacenamiento. */
export const POST = route<Ctx>(async (req, { params }) => {
  requireService(req);
  limit(req, "receipt-upload", 10, 10 * 60_000);
  const token = parse(enrollmentToken, (await params).token);
  const file = await readBody(req, receiptUploadBody);
  const result = await createReceiptUploadUrl(token, file).catch(businessError);
  if (!result.ok && result.reason === "not_found") throw notFound("Matrícula", "a");
  if (!result.ok)
    throw new ApiError(
      "conflict",
      "Esta matrícula no admite nuevos comprobantes en su estado actual.",
    );
  return ok(receiptUploadResponse, result.upload);
});
