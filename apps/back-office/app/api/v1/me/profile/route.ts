import { myProfileResponse } from "@avala/contracts";
import { requireService, requireSessionUserId } from "@/server/api/client";
import { notFound, ok, route } from "@/server/api/respond";
import { getMyProfile } from "@/server/services/my-account.service";

/** «Mi perfil» del sitio público: cursos, certificados y datos de la cuenta con sesión. */
export const GET = route(async (req) => {
  requireService(req);
  const userId = await requireSessionUserId(req);
  const data = await getMyProfile(userId);
  if (!data) throw notFound("Cuenta", "a");
  return ok(myProfileResponse, data);
});
