import { demoRequestBody, demoRequestResponse } from "@avala/contracts";
import { limit, requireService } from "@/server/api/client";
import { ok, readBody, route } from "@/server/api/respond";
import { createDemoRequest } from "@/server/services/demo-request.service";

/** Solicitud de demo desde /para-organizaciones. */
export const POST = route(async (req) => {
  requireService(req);
  limit(req, "demo", 5, 60 * 60_000);
  const { website, ...data } = await readBody(req, demoRequestBody);
  // Campo trampa lleno → bot: se responde igual que a una persona, pero no se guarda.
  if (!website) await createDemoRequest(data);
  return ok(demoRequestResponse, { ok: true }, { status: 201 });
});
