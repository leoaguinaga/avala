import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { z } from "zod";
import { firstNameOf } from "@/lib/first-name";
import { maskEmail, validatePasswordRules } from "@/lib/password-rules";
import { db } from "@/server/db";
import { sendEmail } from "@/server/email/send";
import { appUrl } from "@/lib/app-url";
import { pendingSignupEmail, signupCodeEmail } from "@/server/email/templates";
import { lookupDni } from "@/server/services/identity.service";
import { log } from "@/server/log";

/**
 * Crear cuenta (Fase 6 · cuenta primero). Prototipo: docs/propuestas/cuenta.html, vistas «Crear
 * cuenta» y «Revisa tu correo».
 *
 * Nada se escribe en `users` hasta que la persona prueba que el correo es suyo: el formulario queda
 * en `verifications` (con la contraseña ya cifrada) junto al código de 6 números. Así nadie puede
 * apropiarse de un correo ajeno ni pisar los datos de una cuenta que no es suya.
 */

export const SIGNUP_CODE_MINUTES = 15;
export const SIGNUP_MAX_ATTEMPTS = 5;
/** Espera mínima entre reenvíos del código. */
export const SIGNUP_RESEND_SECONDS = 45;

const PREFIX = "signup:";

export const registerInput = z.object({
  documentType: z.enum(["DNI", "CE"]),
  documentNumber: z.string().trim(),
  firstNames: z.string().trim().max(60).optional(),
  lastNames: z.string().trim().max(60).optional(),
  email: z.string().trim().toLowerCase().max(160),
  phone: z.string(),
  password: z.string().max(128),
  acceptedTerms: z.boolean(),
});
export type RegisterInput = z.input<typeof registerInput>;

const pending = z.object({
  codeHash: z.string(),
  attempts: z.number().int(),
  sentAt: z.number(),
  name: z.string(),
  documentType: z.enum(["DNI", "CE"]),
  documentNumber: z.string(),
  dniVerified: z.boolean(),
  phone: z.string(),
  passwordHash: z.string(),
});
type Pending = z.infer<typeof pending>;

const hashCode = (code: string) => createHash("sha256").update(code).digest("hex");
const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

function sameHash(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

async function sendCode(email: string, name: string, code: string) {
  const mail = signupCodeEmail({
    firstName: firstNameOf(name, ""),
    code,
    expiresInMinutes: SIGNUP_CODE_MINUTES,
  });
  const r = await sendEmail({ to: email, ...mail });
  if (!r.sent) throw new Error("No pudimos enviar el código a tu correo. Inténtalo en un momento.");
}

async function readPending(email: string) {
  const row = await db.verification.findFirst({
    where: { identifier: PREFIX + email },
    orderBy: { createdAt: "desc" },
  });
  if (!row) return null;
  let data: Pending;
  try {
    data = pending.parse(JSON.parse(row.value));
  } catch {
    return null;
  }
  return { row, data };
}

/** Correo en minúsculas y sin espacios. */
const cleanEmail = (raw: string) => raw.trim().toLowerCase();

/**
 * Paso 1: valida el formulario, saca el nombre de RENIEC (si es DNI) y envía el código.
 * Lanza `Error` con el mensaje para la persona si algo no cuadra.
 */
export async function startSignup(
  raw: RegisterInput,
  now = new Date(),
): Promise<{ email: string; emailMasked: string; resendInSeconds: number }> {
  const input = registerInput.parse(raw);
  if (!input.acceptedTerms) throw new Error("Acepta los términos para crear tu cuenta.");

  const doc = input.documentNumber.replace(/\D/g, "");
  if (input.documentType === "DNI" && !/^\d{8}$/.test(doc)) {
    throw new Error("El DNI tiene 8 números.");
  }
  if (input.documentType === "CE" && !/^\d{9,12}$/.test(doc)) {
    throw new Error("Revisa el número de tu carné de extranjería.");
  }

  const email = cleanEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error("Revisa tu correo.");

  const phone = input.phone.replace(/\D/g, "");
  if (!/^9\d{8}$/.test(phone)) throw new Error("El celular tiene 9 números y empieza con 9.");

  const rules = validatePasswordRules(input.password, { email, dni: doc });
  if (!rules.minLength || !rules.hasNumber || !/\p{L}/u.test(input.password)) {
    throw new Error("La contraseña necesita 8 caracteres, con letras y al menos un número.");
  }
  if (!rules.notDniOrEmail)
    throw new Error("La contraseña no puede contener tu documento ni tu correo.");

  // Nombre: el de RENIEC manda; si no responde o es carné, el que escribió la persona.
  let name = "";
  let dniVerified = false;
  if (input.documentType === "DNI") {
    const id = await lookupDni(doc);
    if (id.ok) {
      name = id.identity.fullName;
      dniVerified = true;
    }
  }
  if (!name) {
    const first = input.firstNames?.trim() ?? "";
    const last = input.lastNames?.trim() ?? "";
    if (first.length < 2) throw new Error("Escribe tus nombres.");
    if (last.length < 2) throw new Error("Escribe tus apellidos.");
    name = `${first} ${last}`.replace(/\s+/g, " ");
  }

  const existing = await db.user.findUnique({
    where: { email },
    select: {
      emailVerified: true,
      accounts: { where: { providerId: "credential" }, select: { id: true } },
    },
  });
  if (existing?.accounts.length) {
    throw new Error("Ya hay una cuenta con este correo. Ingresa con tu contraseña o recupérala.");
  }

  // Un documento, una cuenta: si otra cuenta con contraseña ya lo usa, se ingresa con esa.
  const sameDoc = await db.user.findFirst({
    where: {
      documentNumber: doc,
      email: { not: email },
      accounts: { some: { providerId: "credential" } },
    },
    select: { email: true },
  });
  if (sameDoc) {
    throw new Error(
      `Este documento ya tiene una cuenta (${maskEmail(sameDoc.email)}). Ingresa con ese correo o recupera tu contraseña.`,
    );
  }

  const code = newCode();
  const data: Pending = {
    codeHash: hashCode(code),
    attempts: 0,
    sentAt: now.getTime(),
    name,
    documentType: input.documentType,
    documentNumber: doc,
    dniVerified,
    phone,
    passwordHash: await hashPassword(input.password),
  };

  await db.verification.deleteMany({ where: { identifier: PREFIX + email } });
  await db.verification.create({
    data: {
      identifier: PREFIX + email,
      value: JSON.stringify(data),
      expiresAt: new Date(now.getTime() + SIGNUP_CODE_MINUTES * 60_000),
    },
  });
  await sendCode(email, name, code);

  return { email, emailMasked: maskEmail(email), resendInSeconds: SIGNUP_RESEND_SECONDS };
}

/** Reenvía un código nuevo (el anterior deja de servir). */
export async function resendSignupCode(
  rawEmail: string,
  now = new Date(),
): Promise<{ resendInSeconds: number }> {
  const email = cleanEmail(rawEmail);
  const found = await readPending(email);
  if (!found) throw new Error("Vuelve a llenar el formulario para recibir un código.");

  const wait = Math.ceil((found.data.sentAt + SIGNUP_RESEND_SECONDS * 1000 - now.getTime()) / 1000);
  if (wait > 0) return { resendInSeconds: wait };

  const code = newCode();
  await db.verification.update({
    where: { id: found.row.id },
    data: {
      value: JSON.stringify({
        ...found.data,
        codeHash: hashCode(code),
        attempts: 0,
        sentAt: now.getTime(),
      }),
      expiresAt: new Date(now.getTime() + SIGNUP_CODE_MINUTES * 60_000),
    },
  });
  await sendCode(email, found.data.name, code);
  return { resendInSeconds: SIGNUP_RESEND_SECONDS };
}

/**
 * Retomar un registro a medias desde «Ingresar»: la persona llenó el formulario pero no escribió el
 * código. Si la contraseña coincide con la que eligió, le enviamos un código nuevo y sigue desde
 * ahí. Con otra contraseña devuelve `null` (sin revelar que hay un registro pendiente).
 */
export async function resumeSignup(
  rawEmail: string,
  password: string,
  now = new Date(),
): Promise<{ email: string; emailMasked: string; resendInSeconds: number } | null> {
  const email = cleanEmail(rawEmail);
  const found = await readPending(email);
  if (!found || !password) return null;
  const ok = await verifyPassword({ hash: found.data.passwordHash, password }).catch(() => false);
  if (!ok) return null;
  const { resendInSeconds } = await resendSignupCode(email, now);
  return { email, emailMasked: maskEmail(email), resendInSeconds };
}

/**
 * «Recuperar contraseña» con un correo que aún no tiene cuenta, pero sí un registro sin confirmar:
 * en vez de callar, le explicamos por correo cómo terminarlo. Nunca lanza.
 */
export async function notifyPendingSignup(rawEmail: string): Promise<boolean> {
  try {
    const email = cleanEmail(rawEmail);
    const found = await readPending(email);
    if (!found) return false;
    const mail = pendingSignupEmail({
      firstName: firstNameOf(found.data.name, ""),
      loginUrl: appUrl(`/ingresar?correo=${encodeURIComponent(email)}`),
      signupUrl: appUrl("/registrate"),
    });
    return (await sendEmail({ to: email, ...mail })).sent;
  } catch (err) {
    log.error("registro", "No se pudo avisar del registro pendiente", err);
    return false;
  }
}

/**
 * Paso 2: comprueba el código y crea la cuenta (o completa una que nació en una matrícula antigua,
 * sin contraseña). Después, el navegador inicia sesión con el correo y la contraseña que ya tiene.
 */
export async function confirmSignup(
  rawEmail: string,
  rawCode: string,
  now = new Date(),
): Promise<{ email: string; firstName: string }> {
  const email = cleanEmail(rawEmail);
  const code = rawCode.replace(/\D/g, "");
  const found = await readPending(email);
  if (!found) throw new Error("Vuelve a llenar el formulario para recibir un código.");
  const { row, data } = found;

  if (row.expiresAt.getTime() < now.getTime()) {
    throw new Error("El código venció. Pide uno nuevo.");
  }
  if (data.attempts >= SIGNUP_MAX_ATTEMPTS) {
    throw new Error("Hiciste muchos intentos. Pide un código nuevo.");
  }
  if (code.length !== 6 || !sameHash(hashCode(code), data.codeHash)) {
    const attempts = data.attempts + 1;
    await db.verification.update({
      where: { id: row.id },
      data: { value: JSON.stringify({ ...data, attempts }) },
    });
    const left = SIGNUP_MAX_ATTEMPTS - attempts;
    throw new Error(
      left > 0
        ? `Ese código no coincide. Revisa el último correo de Avala (te quedan ${left}).`
        : "Hiciste muchos intentos. Pide un código nuevo.",
    );
  }

  const profile = {
    name: data.name,
    documentType: data.documentType,
    documentNumber: data.documentNumber,
    phone: data.phone,
    emailVerified: true,
    dniVerifiedAt: data.dniVerified ? now : null,
  };

  await db.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { email },
      select: { id: true, accounts: { where: { providerId: "credential" }, select: { id: true } } },
    });
    if (existing?.accounts.length) {
      throw new Error("Ya hay una cuenta con este correo. Ingresa con tu contraseña.");
    }
    const user = existing
      ? await tx.user.update({ where: { id: existing.id }, data: profile })
      : await tx.user.create({ data: { email, ...profile } });
    await tx.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: data.passwordHash,
      },
    });
    await tx.verification.deleteMany({ where: { identifier: PREFIX + email } });
  });

  return { email, firstName: firstNameOf(data.name, "") };
}
