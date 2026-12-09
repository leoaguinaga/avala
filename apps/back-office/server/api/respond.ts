import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorStatus, type ApiError as ApiErrorBody, type ApiErrorCode } from "@avala/contracts";
import { log } from "@/server/log";

/** Política de caché por endpoint (plan 003 · contrato, punto 4). */
export const CACHE = {
  /** Catálogo y páginas públicas: CDN 60 s, sirve viejo hasta 5 min mientras revalida. */
  catalog: "public, s-maxage=60, stale-while-revalidate=300",
  /** Imágenes OG: cambian poco. */
  image: "public, s-maxage=3600, stale-while-revalidate=86400",
  /** Datos personales o con efectos (registro de verificaciones, límites por IP). */
  none: "private, no-store",
} as const;
export type CachePolicy = keyof typeof CACHE;

/** Error con forma de contrato. Lánzalo desde un handler; `route()` lo convierte en respuesta. */
export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly headers?: Record<string, string>,
  ) {
    super(message);
  }
}

/** 404 con mensaje concordado: notFound("Curso") → «Curso no encontrado.»; notFound("Matrícula", "a"). */
export const notFound = (what = "Recurso", ending: "o" | "a" = "o") =>
  new ApiError("not_found", `${what} no encontrad${ending}.`);

export function errorResponse(
  code: ApiErrorCode,
  message: string,
  headers?: Record<string, string>,
) {
  const body: ApiErrorBody = { error: { code, message } };
  return NextResponse.json(body, {
    status: apiErrorStatus[code],
    headers: { "Cache-Control": CACHE.none, ...headers },
  });
}

/**
 * Respuesta JSON validada contra el esquema de salida del contrato. Si el servicio devuelve algo
 * que no cumple el contrato, falla aquí (500) en lugar de romper en silencio al Front-Office.
 */
export function ok<S extends z.ZodType>(
  schema: S,
  data: z.input<S>,
  { status = 200, cache = "none" }: { status?: number; cache?: CachePolicy } = {},
) {
  const parsed = schema.parse(data);
  return NextResponse.json(parsed, { status, headers: { "Cache-Control": CACHE[cache] } });
}

/** Lee y valida el cuerpo JSON. Cuerpo ausente o mal formado → 400. */
export async function readBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError("bad_request", "El cuerpo debe ser JSON.");
  }
  return parse(schema, raw);
}

/** Valida parámetros (ruta o query). Inválido → 400 con el primer problema. */
export function parse<S extends z.ZodType>(schema: S, raw: unknown): z.output<S> {
  const r = schema.safeParse(raw);
  if (!r.success) {
    const issue = r.error.issues[0];
    const where = issue?.path.length ? `${issue.path.join(".")}: ` : "";
    throw new ApiError("bad_request", `${where}${issue?.message ?? "Datos inválidos."}`);
  }
  return r.data;
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Envuelve un handler: ApiError → su respuesta; cualquier otra excepción → 500 sin detalles. */
export function route<C>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) return errorResponse(err.code, err.message, err.headers);
      log.error("api/v1", `${req.method} ${new URL(req.url).pathname}`, err);
      return errorResponse("internal", "Error interno. Inténtalo de nuevo en un momento.");
    }
  };
}

/**
 * Los servicios señalan errores de negocio con `throw new Error("mensaje para el usuario")`.
 * Solo esos (Error «plano») se devuelven como 400 con su mensaje; los de Prisma, tipos, red…
 * se relanzan y acaban en 500 sin filtrar detalles.
 */
export function businessError(err: unknown): never {
  if (err instanceof Error && err.constructor === Error)
    throw new ApiError("bad_request", err.message);
  throw err;
}
