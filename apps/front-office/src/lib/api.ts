/**
 * Cliente de la API del Back-Office (/api/v1), solo para el servidor de Astro (páginas SSR y Actions).
 * El navegador nunca llama a la API pública: así no hay CORS ni claves en el cliente.
 *
 * Cada llamada envía la clave de servicio y la IP real del visitante, para que el límite de consultas
 * del Back-Office cuente por persona y no por servidor de Astro.
 */
import { AVALA_API_URL, AVALA_SERVICE_KEY } from "astro:env/server";
import {
  apiError,
  CLIENT_IP_HEADER,
  ME_API,
  PUBLIC_API,
  SERVICE_KEY_HEADER,
  type ApiErrorCode,
} from "@avala/contracts";
import type { z } from "zod";

/**
 * IP del visitante sin romper la página: el adaptador de Vercel lanza un error si la petición no trae
 * `x-forwarded-for` (health checks, pruebas locales). Sin IP, el Back-Office cuenta por servidor.
 */
export function clientIp(ctx: { readonly clientAddress: string }): string | undefined {
  try {
    return ctx.clientAddress;
  } catch {
    return undefined;
  }
}

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; status: number; code: ApiErrorCode; message: string };

interface CallOptions {
  /** IP del visitante: `clientIp(Astro)` o `clientIp(ctx)`. */
  clientIp?: string;
  method?: "GET" | "POST";
  body?: unknown;
  /**
   * Cookie del visitante, solo para /api/v1/me (sesión del alumno). Se reenvía tal cual al
   * Back-Office desde el servidor; nunca se guarda ni se cachea.
   */
  cookie?: string | null;
  /** Prefijo de la API: la pública (por defecto) o la de la cuenta con sesión. */
  base?: typeof PUBLIC_API | typeof ME_API;
}

function headers({ clientIp, body, cookie }: CallOptions): HeadersInit {
  const h: Record<string, string> = { accept: "application/json" };
  if (AVALA_SERVICE_KEY) h[SERVICE_KEY_HEADER] = AVALA_SERVICE_KEY;
  if (clientIp) h[CLIENT_IP_HEADER] = clientIp;
  if (cookie) h.cookie = cookie;
  if (body !== undefined) h["content-type"] = "application/json";
  return h;
}

/** Llama a /api/v1/public{path} (o /api/v1/me{path} con `base: ME_API`) y valida la respuesta con el esquema del contrato. */
export async function callApi<S extends z.ZodType>(
  path: string,
  schema: S,
  opts: CallOptions = {},
): Promise<ApiResult<z.output<S>>> {
  const url = `${AVALA_API_URL.replace(/\/$/, "")}${opts.base ?? PUBLIC_API}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? "GET",
      headers: headers(opts),
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    return { ok: false, status: 503, code: "internal", message: "No pudimos conectar con Avala." };
  }

  const json: unknown = await res.json().catch(() => null);
  if (res.ok) {
    const parsed = schema.safeParse(json);
    if (parsed.success) return { ok: true, data: parsed.data };
    console.error("[api] respuesta fuera de contrato", path, parsed.error.issues.slice(0, 3));
    return {
      ok: false,
      status: 502,
      code: "internal",
      message: "Respuesta inesperada del servidor.",
    };
  }
  const err = apiError.safeParse(json);
  return err.success
    ? { ok: false, status: res.status, ...err.data.error }
    : { ok: false, status: res.status, code: "internal", message: "Error del servidor." };
}

/** Atajo de páginas: devuelve los datos, `null` si no existen (404) y lanza en cualquier otro error. */
export async function getOrNull<S extends z.ZodType>(
  path: string,
  schema: S,
  opts: CallOptions = {},
): Promise<z.output<S> | null> {
  const r = await callApi(path, schema, opts);
  if (r.ok) return r.data;
  if (r.status === 404) return null;
  throw new ApiFailure(r.status, r.code, r.message);
}

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
  }
}
