import "server-only";
import { Resend } from "resend";
import { env } from "@/lib/env";
import { log } from "@/server/log";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Nombre visible del remitente (p. ej. «Instituto Contable del Norte vía Avala»). */
  fromName?: string;
  replyTo?: string | null;
}

export type EmailResult = { sent: true; id: string | null } | { sent: false; reason: string };

let client: Resend | null = null;

/** «Nombre <correo>» → correo; un correo suelto se devuelve tal cual. */
function addressOf(from: string): string {
  return /<([^>]+)>/.exec(from)?.[1]?.trim() ?? from.trim();
}

/**
 * Envía un correo transaccional con Resend. Nunca lanza: un correo que falla no debe deshacer
 * la operación que lo originó (confirmar un pago, crear una invitación). Quien llama decide qué
 * mostrar con el resultado.
 *
 * Sin RESEND_API_KEY, fuera de producción el correo se imprime en la consola del servidor.
 */
export async function sendEmail(msg: EmailMessage): Promise<EmailResult> {
  const from = msg.fromName
    ? `${msg.fromName.replace(/[<>"]/g, "")} <${addressOf(env.EMAIL_FROM)}>`
    : env.EMAIL_FROM;

  if (!env.RESEND_API_KEY) {
    if (process.env.NODE_ENV === "production") {
      log.error("correo", `RESEND_API_KEY no está definida; no se envió «${msg.subject}».`);
      return { sent: false, reason: "not_configured" };
    }
    // Solo en desarrollo: el correo (con sus enlaces) se imprime para poder seguirlo.
    log.info(
      "correo",
      `sin RESEND_API_KEY, se imprime\nDe: ${from}\nPara: ${msg.to}\nAsunto: ${msg.subject}\n${msg.text}\n`,
    );
    return { sent: true, id: null };
  }

  try {
    client ??= new Resend(env.RESEND_API_KEY);
    const { data, error } = await client.emails.send({
      from,
      to: msg.to,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      ...(msg.replyTo ? { replyTo: msg.replyTo } : {}),
    });
    if (error) {
      log.error("correo", `Resend rechazó «${msg.subject}»`, undefined, {
        reason: error.name,
        detail: error.message,
      });
      return { sent: false, reason: error.name };
    }
    return { sent: true, id: data?.id ?? null };
  } catch (err) {
    log.error("correo", `No se pudo enviar «${msg.subject}»`, err);
    return { sent: false, reason: "network" };
  }
}
