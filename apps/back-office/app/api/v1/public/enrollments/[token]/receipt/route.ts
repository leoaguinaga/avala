import { enrollmentToken, submitReceiptBody, submitReceiptResponse } from "@avala/contracts";
import { limit, requireService } from "@/server/api/client";
import { businessError, ok, parse, readBody, route } from "@/server/api/respond";
import { submitEnrollmentPaymentReceipt } from "@/server/services/enrollment.service";

type Ctx = { params: Promise<{ token: string }> };

/** El estudiante informa su pago (método, código de operación y foto ya subida). */
export const POST = route<Ctx>(async (req, { params }) => {
  requireService(req);
  limit(req, "receipt", 10, 10 * 60_000);
  const accessToken = parse(enrollmentToken, (await params).token);
  const body = await readBody(req, submitReceiptBody);
  const res = await submitEnrollmentPaymentReceipt({ accessToken, ...body }).catch(businessError);
  return ok(submitReceiptResponse, { status: res.status });
});
