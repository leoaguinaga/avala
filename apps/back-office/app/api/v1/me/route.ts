import { meResponse } from "@avala/contracts";
import { requireService, sessionUserId } from "@/server/api/client";
import { ok, route } from "@/server/api/respond";
import { getMe } from "@/server/services/my-account.service";

/**
 * ¿Hay sesión? El servidor de Astro lo pregunta reenviando la cookie del visitante (menú de cuenta y
 * caja de matrícula). Nunca se cachea.
 */
export const GET = route(async (req) => {
  requireService(req);
  const id = await sessionUserId(req);
  return ok(meResponse, { user: id ? await getMe(id) : null });
});
