import "server-only";

/**
 * Consulta de identidad por DNI (RENIEC) a través de Decolecta.
 *
 * - El token vive solo en el servidor (DECOLECTA_TOKEN en .env.local). Nunca llega al navegador.
 * - Sin token, el servicio funciona en modo simulado con datos de ejemplo.
 * - Quien llama debe aplicar límite de consultas (ver features/enrollment/identity-actions.ts)
 *   para que el formulario no sirva para enumerar DNI → nombre.
 */

export interface DniIdentity {
  dni: string;
  firstName: string;
  firstLastName: string;
  secondLastName: string;
  /** "Rosa Quispe Huamán" en tipo título, listo para el certificado. */
  fullName: string;
}

export type DniLookupResult =
  | { ok: true; identity: DniIdentity; source: "decolecta" | "simulado" }
  | { ok: false; code: "invalid" | "not_found" | "unavailable" };

const DNI_RE = /^\d{8}$/;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; identity: DniIdentity }>();

/** Datos de ejemplo del modo simulado. "11111111" simula que RENIEC no responde. */
const DEMO: Record<
  string,
  { first_name: string; first_last_name: string; second_last_name: string }
> = {
  "45874521": { first_name: "ROSA", first_last_name: "QUISPE", second_last_name: "HUAMÁN" },
  "70215566": { first_name: "MILAGROS", first_last_name: "PUICÓN", second_last_name: "SANTA CRUZ" },
};
const DEMO_DOWN = "11111111";

const LOWER_WORDS = new Set(["de", "del", "la", "las", "los", "y"]);

/** "QUISPE DE LA CRUZ" → "Quispe de la Cruz". */
export function toTitleCase(raw: string): string {
  return raw
    .trim()
    .toLocaleLowerCase("es-PE")
    .split(/\s+/)
    .map((w, i) =>
      i > 0 && LOWER_WORDS.has(w) ? w : w.charAt(0).toLocaleUpperCase("es-PE") + w.slice(1),
    )
    .join(" ");
}

function toIdentity(
  dni: string,
  r: { first_name: string; first_last_name: string; second_last_name: string },
): DniIdentity {
  const firstName = toTitleCase(r.first_name);
  const firstLastName = toTitleCase(r.first_last_name);
  const secondLastName = toTitleCase(r.second_last_name ?? "");
  return {
    dni,
    firstName,
    firstLastName,
    secondLastName,
    fullName: [firstName, firstLastName, secondLastName].filter(Boolean).join(" "),
  };
}

export function isSimulatedIdentity(): boolean {
  return !process.env.DECOLECTA_TOKEN;
}

export async function lookupDni(
  rawDni: string,
  { fetchImpl = fetch, now = Date.now() }: { fetchImpl?: typeof fetch; now?: number } = {},
): Promise<DniLookupResult> {
  const dni = rawDni.replace(/\D/g, "");
  if (!DNI_RE.test(dni)) return { ok: false, code: "invalid" };

  const hit = cache.get(dni);
  if (hit && now - hit.at < CACHE_TTL_MS) {
    return {
      ok: true,
      identity: hit.identity,
      source: isSimulatedIdentity() ? "simulado" : "decolecta",
    };
  }

  const token = process.env.DECOLECTA_TOKEN;
  if (!token) {
    await new Promise((r) => setTimeout(r, process.env.NODE_ENV === "test" ? 0 : 600));
    if (dni === DEMO_DOWN) return { ok: false, code: "unavailable" };
    const demo = DEMO[dni];
    if (!demo) return { ok: false, code: "not_found" };
    const identity = toIdentity(dni, demo);
    cache.set(dni, { at: now, identity });
    return { ok: true, identity, source: "simulado" };
  }

  try {
    const res = await fetchImpl(`https://api.decolecta.com/v1/reniec/dni?numero=${dni}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (res.status === 404 || res.status === 422) return { ok: false, code: "not_found" };
    if (!res.ok) return { ok: false, code: "unavailable" };
    const body = (await res.json()) as Partial<{
      first_name: string;
      first_last_name: string;
      second_last_name: string;
    }>;
    if (!body.first_name || !body.first_last_name) return { ok: false, code: "not_found" };
    const identity = toIdentity(dni, {
      first_name: body.first_name,
      first_last_name: body.first_last_name,
      second_last_name: body.second_last_name ?? "",
    });
    cache.set(dni, { at: now, identity });
    return { ok: true, identity, source: "decolecta" };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}

/** Solo para pruebas. */
export function __clearIdentityCache() {
  cache.clear();
}
