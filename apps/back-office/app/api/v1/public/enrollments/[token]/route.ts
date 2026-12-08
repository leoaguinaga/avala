import { enrollmentCheckoutResponse, enrollmentToken } from "@avala/contracts";
import { requireService } from "@/server/api/client";
import { notFound, ok, parse, route } from "@/server/api/respond";
import { getEnrollmentCheckoutByToken } from "@/server/services/enrollment.service";

type Ctx = { params: Promise<{ token: string }> };

/** Estado de una matrícula para /m/:token. Datos personales: solo con clave de servicio, sin caché. */
export const GET = route<Ctx>(async (req, { params }) => {
  requireService(req);
  const token = parse(enrollmentToken, (await params).token);
  const data = await getEnrollmentCheckoutByToken(token);
  if (!data) throw notFound("Matrícula", "a");
  return ok(enrollmentCheckoutResponse, data);
});
