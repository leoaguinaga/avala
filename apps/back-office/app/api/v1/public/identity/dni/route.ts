import { dniLookupBody, dniLookupResponse, type DniLookupResponse } from "@avala/contracts";
import { limit, requireService } from "@/server/api/client";
import { ok, readBody, route } from "@/server/api/respond";
import { lookupDni } from "@/server/services/identity.service";

/**
 * Autocompleta nombre y apellidos desde el DNI en la matrícula. Límite estricto (8/min y 40/h por
 * visitante) para que no sirva para enumerar DNI → nombre.
 */
export const POST = route(async (req) => {
  requireService(req);
  limit(req, "dni:m", 8, 60_000);
  limit(req, "dni:h", 40, 60 * 60_000);
  const { dni } = await readBody(req, dniLookupBody);
  const r = await lookupDni(dni);
  const body: DniLookupResponse = r.ok
    ? {
        status: "found",
        firstName: r.identity.firstName,
        lastNames: [r.identity.firstLastName, r.identity.secondLastName].filter(Boolean).join(" "),
        fullName: r.identity.fullName,
        simulated: r.source === "simulado",
      }
    : { status: r.code };
  return ok(dniLookupResponse, body);
});
