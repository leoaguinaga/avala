import "server-only";
import { timingSafeEqual } from "node:crypto";
import { CLIENT_IP_HEADER, SERVICE_KEY_HEADER } from "@avala/contracts";
import { auth } from "@/server/auth";
import { checkRateLimit } from "@/server/rate-limit";
import { ApiError } from "./respond";
import { log } from "@/server/log";

function sameSecret(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** ¿La petición viene del Front-Office (clave de servicio válida)? */
export function isTrustedService(req: Request): boolean {
  const expected = process.env.AVALA_SERVICE_KEY;
  const given = req.headers.get(SERVICE_KEY_HEADER);
  return Boolean(expected && given && sameSecret(given, expected));
}

/**
 * Exige la clave de servicio. Se usa en todo lo que escribe o consulta datos sensibles
 * (matrícula, DNI, demo): el navegador nunca llama a estos endpoints directamente.
 */
export function requireService(req: Request): void {
  if (!process.env.AVALA_SERVICE_KEY) {
    log.error("api/v1", "Falta AVALA_SERVICE_KEY: los endpoints de servicio están cerrados.");
    throw new ApiError("internal", "Servicio no configurado.");
  }
  if (!isTrustedService(req)) throw new ApiError("unauthorized", "Clave de servicio inválida.");
}

/**
 * IP del visitante para el límite de consultas. Con clave de servicio se usa la que reenvía el
 * Front-Office; sin ella, la que ve la plataforma.
 */
export function clientIp(req: Request): string {
  const h = req.headers;
  if (isTrustedService(req)) {
    const forwarded = h.get(CLIENT_IP_HEADER)?.trim();
    if (forwarded) return forwarded;
  }
  return (
    h.get("cf-connecting-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

/** Aplica un límite por IP; si se supera → 429 con Retry-After. */
export function limit(req: Request, bucket: string, max: number, windowMs: number): void {
  if (!checkRateLimit(`${bucket}:${clientIp(req)}`, max, windowMs).allowed) {
    throw new ApiError(
      "rate_limited",
      "Demasiadas consultas. Espera un momento e inténtalo de nuevo.",
      {
        "Retry-After": String(Math.ceil(windowMs / 1000)),
      },
    );
  }
}

/**
 * Usuario de la sesión que reenvía el Front-Office (cookie de Better Auth). Sin sesión → 401.
 * Solo para /api/v1/me/*: allí la cookie es la autorización y la clave de servicio, el origen.
 */
export async function sessionUserId(req: Request): Promise<string | null> {
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  return session?.user?.id ?? null;
}

export async function requireSessionUserId(req: Request): Promise<string> {
  const id = await sessionUserId(req);
  if (!id) throw new ApiError("unauthorized", "Ingresa a tu cuenta para continuar.");
  return id;
}
