"use server";

import { headers } from "next/headers";
import { checkRateLimit } from "@/server/rate-limit";
import { isSimulatedIdentity, lookupDni } from "@/server/services/identity.service";
import {
  confirmSignup,
  resendSignupCode,
  resumeSignup,
  startSignup,
  type RegisterInput,
} from "@/server/services/registration.service";
import { log } from "@/server/log";

/** IP del visitante para los límites de consulta de estas acciones. */
async function ip(): Promise<string> {
  const h = await headers();
  return (
    h.get("cf-connecting-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

async function allowed(bucket: string, max: number, windowMs: number) {
  return checkRateLimit(`${bucket}:${await ip()}`, max, windowMs).allowed;
}

const TOO_MANY = "Hiciste muchos intentos seguidos. Espera unos minutos e inténtalo de nuevo.";

function fail(err: unknown, fallback: string) {
  // Solo los errores de negocio («Error» plano) llevan un mensaje pensado para la persona.
  if (err instanceof Error && err.constructor === Error) return err.message;
  log.error("registro", "fallo inesperado", err);
  return fallback;
}

export type DniLookupState =
  | { status: "found"; fullName: string; simulated: boolean }
  | { status: "not_found" | "unavailable" | "limited" };

/**
 * Nombre según RENIEC para el formulario. Límite estricto (8/min, 40/h) para que no sirva para
 * enumerar DNI → nombre. Al crear la cuenta el servidor vuelve a consultar: el nombre del navegador
 * no se usa.
 */
export async function lookupDniAction(dni: string): Promise<DniLookupState> {
  if (!(await allowed("reg-dni:m", 8, 60_000)) || !(await allowed("reg-dni:h", 40, 3_600_000))) {
    return { status: "limited" };
  }
  const r = await lookupDni(dni);
  if (r.ok)
    return { status: "found", fullName: r.identity.fullName, simulated: isSimulatedIdentity() };
  return { status: r.code === "unavailable" ? "unavailable" : "not_found" };
}

export async function startSignupAction(
  input: RegisterInput,
): Promise<
  | { ok: true; email: string; emailMasked: string; resendInSeconds: number }
  | { ok: false; error: string }
> {
  if (!(await allowed("reg-start", 6, 10 * 60_000))) return { ok: false, error: TOO_MANY };
  try {
    return { ok: true, ...(await startSignup(input)) };
  } catch (err) {
    return { ok: false, error: fail(err, "No pudimos crear tu cuenta. Inténtalo en un momento.") };
  }
}

export async function resendSignupCodeAction(
  email: string,
): Promise<{ ok: true; resendInSeconds: number } | { ok: false; error: string }> {
  if (!(await allowed("reg-resend", 5, 10 * 60_000))) return { ok: false, error: TOO_MANY };
  try {
    return { ok: true, ...(await resendSignupCode(email)) };
  } catch (err) {
    return { ok: false, error: fail(err, "No pudimos reenviar el código.") };
  }
}

export async function confirmSignupAction(
  email: string,
  code: string,
): Promise<{ ok: true; firstName: string } | { ok: false; error: string }> {
  if (!(await allowed("reg-code", 20, 10 * 60_000))) return { ok: false, error: TOO_MANY };
  try {
    const r = await confirmSignup(email, code);
    return { ok: true, firstName: r.firstName };
  } catch (err) {
    return { ok: false, error: fail(err, "No pudimos confirmar tu correo. Inténtalo de nuevo.") };
  }
}

/**
 * Desde «Ingresar», cuando la contraseña no abre ninguna cuenta: si hay un registro sin confirmar con
 * ese correo y esa misma contraseña, reenvía el código para terminarlo. `pending: false` en
 * cualquier otro caso (el login muestra el error de siempre).
 */
export async function resumeSignupAction(
  email: string,
  password: string,
): Promise<{ pending: true; email: string; resendInSeconds: number } | { pending: false }> {
  if (!(await allowed("reg-resume", 10, 10 * 60_000))) return { pending: false };
  try {
    const r = await resumeSignup(email, password);
    return r
      ? { pending: true, email: r.email, resendInSeconds: r.resendInSeconds }
      : { pending: false };
  } catch (err) {
    log.error("registro", "No se pudo consultar el registro pendiente", err);
    return { pending: false };
  }
}
