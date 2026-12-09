import "server-only";

import { Prisma } from "@prisma/client";
import { AuthorizationError } from "@/server/policies";

/**
 * Log del servidor. Una línea por evento con su ámbito (`[correo]`, `[db]`, `[acción]`…).
 *
 * - En desarrollo: texto legible, con la pila del error.
 * - En producción: una línea JSON (nivel, ámbito, mensaje, contexto, error) para que el proveedor
 *   la indexe. Nunca se loguean contraseñas, tokens ni documentos: el contexto lo arma quien llama y
 *   lleva ids, no datos personales.
 */

type Level = "debug" | "info" | "warn" | "error";
type Context = Record<string, unknown>;

const isProd = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

function serializeError(err: unknown) {
  if (err instanceof Error) {
    const out: Record<string, unknown> = { name: err.name, message: err.message };
    if ("code" in err && err.code) out.code = err.code;
    if (err.stack) out.stack = err.stack.split("\n").slice(0, 8).join("\n");
    return out;
  }
  return { message: String(err) };
}

function write(level: Level, scope: string, message: string, ctx?: Context, err?: unknown) {
  if (isTest && level !== "error") return;
  const sink = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
  if (isProd) {
    sink(
      JSON.stringify({
        t: new Date().toISOString(),
        level,
        scope,
        msg: message,
        ...(ctx ? { ctx } : {}),
        ...(err !== undefined ? { err: serializeError(err) } : {}),
      }),
    );
    return;
  }
  const head = `[${scope}] ${message}`;
  const extra = ctx && Object.keys(ctx).length > 0 ? ` ${JSON.stringify(ctx)}` : "";
  if (err !== undefined) sink(head + extra, err);
  else sink(head + extra);
}

export const log = {
  debug: (scope: string, message: string, ctx?: Context) => {
    if (!isProd) write("debug", scope, message, ctx);
  },
  info: (scope: string, message: string, ctx?: Context) => write("info", scope, message, ctx),
  warn: (scope: string, message: string, ctx?: Context) => write("warn", scope, message, ctx),
  error: (scope: string, message: string, err?: unknown, ctx?: Context) =>
    write("error", scope, message, ctx, err),
};

/**
 * ¿El error es un mensaje pensado para el usuario? Los servicios lanzan `AuthorizationError` o
 * `Error` con texto propio («El curso ya está publicado»). Todo lo demás (Prisma, TypeError, red…)
 * es un fallo interno: no se muestra tal cual.
 */
export function isUserFacingError(err: unknown): err is Error {
  if (err instanceof AuthorizationError) return true;
  // Better Auth: «contraseña incorrecta», «correo ya registrado»… son para el usuario.
  if (err instanceof Error && err.name === "APIError") return true;
  if (
    err instanceof Prisma.PrismaClientKnownRequestError ||
    err instanceof Prisma.PrismaClientUnknownRequestError ||
    err instanceof Prisma.PrismaClientValidationError ||
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientRustPanicError
  ) {
    return false;
  }
  return err instanceof Error && err.constructor === Error;
}

/**
 * Mensaje para devolver desde una acción de servidor. Si el error es interno, queda en el log con
 * su ámbito y el usuario ve `fallback`.
 */
export function actionErrorMessage(scope: string, err: unknown, fallback: string): string {
  if (isUserFacingError(err)) return err.message;
  log.error(scope, "fallo inesperado", err);
  return fallback;
}
