import { createEnrollmentResponse, meEnrollmentBody } from "@avala/contracts";
import { limit, requireService, requireSessionUserId } from "@/server/api/client";
import { businessError, ok, readBody, route } from "@/server/api/respond";
import { requestEnrollmentForUser } from "@/server/services/enrollment.service";

/** «Matricularme» con sesión: reserva el cupo a nombre de la cuenta (sin formulario de datos). */
export const POST = route(async (req) => {
  requireService(req);
  const userId = await requireSessionUserId(req);
  limit(req, "enroll", 10, 10 * 60_000);
  const body = await readBody(req, meEnrollmentBody);
  const result = await requestEnrollmentForUser({ userId, ...body }).catch(businessError);
  return ok(createEnrollmentResponse, result, { status: 201 });
});
