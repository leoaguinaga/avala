import { createEnrollmentBody, createEnrollmentResponse } from "@avala/contracts";
import { limit, requireService } from "@/server/api/client";
import { businessError, ok, readBody, route } from "@/server/api/respond";
import { requestPublicEnrollment } from "@/server/services/public-enrollment.service";

/** Solicitud de matrícula desde /o/:org/cursos/:curso. Solo el Front-Office (clave de servicio). */
export const POST = route(async (req) => {
  requireService(req);
  limit(req, "enroll", 10, 10 * 60_000);
  const body = await readBody(req, createEnrollmentBody);
  const result = await requestPublicEnrollment(body).catch(businessError);
  return ok(createEnrollmentResponse, result, { status: 201 });
});
