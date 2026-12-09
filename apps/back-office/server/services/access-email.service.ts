import "server-only";
import crypto from "node:crypto";
import { appUrl } from "@/lib/app-url";
import { firstNameOf } from "@/lib/first-name";
import { orgInitials } from "@/lib/org-initials";
import { db } from "@/server/db";
import { sendEmail } from "@/server/email/send";
import {
  accessEnabledEmail,
  certificateIssuedEmail,
  certificateRevokedEmail,
  invitationEmail,
  teamInvitationEmail,
  passwordResetEmail,
  paymentObservedEmail,
  reservationReminderEmail,
  type EmailOrg,
  type ReceiptLine,
} from "@/server/email/templates";
import { siteHref } from "@/lib/site-url";
import { soles, whenText } from "@/lib/panel-format";
import { log } from "@/server/log";

/** Días de vigencia de una invitación (crear contraseña). */
export const INVITATION_DAYS = 7;

export function generateSecureToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

/**
 * Qué pasó con el correo de acceso tras confirmar un pago:
 * - `invitation`: el alumno no tenía contraseña; se le envió el enlace para crearla.
 * - `access`: ya tenía cuenta; se le avisó que el curso está habilitado.
 * - `failed`: el correo no salió (la confirmación del pago sigue en pie).
 * - `skipped`: el curso no pertenece a una organización; no hay invitación posible.
 */
export type AccessEmailOutcome = "invitation" | "access" | "failed" | "skipped";

function emailOrg(org: { name: string; accentColor: string; initials: string | null }): EmailOrg {
  return {
    name: org.name,
    accentColor: org.accentColor,
    initials: orgInitials(org.name, org.initials),
  };
}

/** Envía el correo de una invitación existente (alta tras el pago o reenvío de una vencida). */
export async function sendInvitationEmail(
  invitationId: string,
  receipt?: ReceiptLine | null,
): Promise<boolean> {
  const inv = await db.invitation.findUnique({
    where: { id: invitationId },
    include: { organization: true, course: { select: { title: true } } },
  });
  if (!inv || inv.acceptedAt) return false;
  const days = Math.max(1, Math.round((inv.expiresAt.getTime() - Date.now()) / 86_400_000));
  const mail = invitationEmail({
    firstName: firstNameOf(inv.name, "hola"),
    org: emailOrg(inv.organization),
    courseTitle: inv.course?.title ?? null,
    url: appUrl(`/invitacion/${inv.token}`),
    expiresInDays: days,
    receipt,
  });
  const res = await sendEmail({
    to: inv.email,
    ...mail,
    fromName: `${inv.organization.name} vía Avala`,
    replyTo: inv.organization.contactEmail,
  });
  return res.sent;
}

const TEAM_ROLE_LABEL: Record<string, string> = {
  OWNER: "Propietario",
  ADMIN: "Administrador",
  INSTRUCTOR: "Docente",
};

/** Correo de una invitación al equipo (P15i). No lanza: devuelve si se envió. */
export async function sendTeamInvitationEmail(invitationId: string): Promise<boolean> {
  try {
    const inv = await db.invitation.findUnique({
      where: { id: invitationId },
      include: { organization: true, course: { select: { title: true } } },
    });
    if (!inv || inv.acceptedAt) return false;
    const days = Math.max(1, Math.round((inv.expiresAt.getTime() - Date.now()) / 86_400_000));
    const mail = teamInvitationEmail({
      firstName: firstNameOf(inv.name, "hola"),
      org: emailOrg(inv.organization),
      roleLabel: TEAM_ROLE_LABEL[inv.role] ?? "Docente",
      courseTitle: inv.course?.title ?? null,
      url: appUrl(`/invitacion/${inv.token}`),
      expiresInDays: days,
    });
    const res = await sendEmail({
      to: inv.email,
      ...mail,
      fromName: `${inv.organization.name} vía Avala`,
      replyTo: inv.organization.contactEmail,
    });
    return res.sent;
  } catch (err) {
    log.error("correo", "No se pudo enviar la invitación al equipo", err);
    return false;
  }
}

/**
 * Tras confirmar el pago de una matrícula, da acceso al alumno por correo. Nunca lanza: el pago
 * ya quedó confirmado y un correo fallido no debe deshacerlo.
 */
export async function notifyEnrollmentActivated(
  enrollmentId: string,
  now = new Date(),
): Promise<AccessEmailOutcome> {
  try {
    const enrollment = await db.enrollment.findUnique({
      where: { id: enrollmentId },
      include: {
        user: { select: { id: true, name: true, email: true, documentNumber: true } },
        course: { select: { id: true, title: true, organization: true } },
      },
    });
    const org = enrollment?.course.organization;
    if (!enrollment || !org) return "skipped";
    const { user, course } = enrollment;
    const receipt = await receiptLineOf(enrollment.id);

    const hasPassword = await db.account.findFirst({
      where: { userId: user.id, providerId: "credential", password: { not: null } },
      select: { id: true },
    });

    if (hasPassword) {
      const mail = accessEnabledEmail({
        firstName: firstNameOf(user.name, "hola"),
        org: emailOrg(org),
        courseTitle: course.title,
        url: appUrl("/aula"),
        receipt,
      });
      const res = await sendEmail({
        to: user.email,
        ...mail,
        fromName: `${org.name} vía Avala`,
        replyTo: org.contactEmail,
      });
      return res.sent ? "access" : "failed";
    }

    // Sin contraseña: se reutiliza la invitación pendiente de este curso (con enlace nuevo) o se crea.
    const token = generateSecureToken();
    const expiresAt = new Date(now.getTime() + INVITATION_DAYS * 86_400_000);
    const pending = await db.invitation.findFirst({
      where: { email: user.email, organizationId: org.id, courseId: course.id, acceptedAt: null },
      select: { id: true },
    });
    const invitation = pending
      ? await db.invitation.update({ where: { id: pending.id }, data: { token, expiresAt } })
      : await db.invitation.create({
          data: {
            token,
            email: user.email,
            name: user.name,
            documentNumber: user.documentNumber,
            role: "STUDENT",
            organizationId: org.id,
            courseId: course.id,
            expiresAt,
          },
        });

    return (await sendInvitationEmail(invitation.id, receipt)) ? "invitation" : "failed";
  } catch (err) {
    log.error("correo", "No se pudo preparar el acceso del alumno", err);
    return "failed";
  }
}

/** Correo con el enlace para restablecer la contraseña. */
export async function sendPasswordResetEmail(to: string, token: string, minutes: number) {
  const mail = passwordResetEmail({
    url: appUrl(`/recuperar/${token}`),
    expiresInMinutes: minutes,
  });
  return sendEmail({ to, ...mail });
}

/** Línea del recibo interno de una matrícula confirmada, o `null` si aún no tiene número. */
async function receiptLineOf(enrollmentId: string): Promise<ReceiptLine | null> {
  const e = await db.enrollment.findUnique({
    where: { id: enrollmentId },
    select: {
      receiptNumber: true,
      activatedAt: true,
      paymentAmountReceived: true,
      course: { select: { pricePen: true } },
      group: { select: { pricePen: true } },
    },
  });
  if (!e?.receiptNumber) return null;
  const amount = e.paymentAmountReceived ?? e.group?.pricePen ?? e.course.pricePen;
  return {
    number: e.receiptNumber,
    amount: amount == null ? "—" : soles(Number(amount)),
    date: new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(e.activatedAt ?? new Date()),
  };
}

async function enrollmentForEmail(enrollmentId: string) {
  return db.enrollment.findUnique({
    where: { id: enrollmentId },
    select: {
      accessToken: true,
      reservedUntil: true,
      user: { select: { name: true, email: true } },
      course: { select: { title: true, organization: true } },
    },
  });
}

/** Correo al alumno cuando la organización observa su pago. Nunca lanza. */
export async function sendPaymentObservedEmail(enrollmentId: string, message: string) {
  try {
    const e = await enrollmentForEmail(enrollmentId);
    const org = e?.course.organization;
    if (!e || !org || !e.accessToken) return false;
    const mail = paymentObservedEmail({
      firstName: firstNameOf(e.user.name, "hola"),
      org: emailOrg(org),
      courseTitle: e.course.title,
      message,
      url: siteHref(`/m/${e.accessToken}`),
    });
    const res = await sendEmail({
      to: e.user.email,
      ...mail,
      fromName: `${org.name} vía Avala`,
      replyTo: org.contactEmail,
    });
    return res.sent;
  } catch (err) {
    log.error("correo", "No se pudo avisar la observación del pago", err);
    return false;
  }
}

/** Recordatorio de una reserva sin comprobante. Nunca lanza. */
export async function sendReservationReminderEmail(enrollmentId: string, now = new Date()) {
  try {
    const e = await enrollmentForEmail(enrollmentId);
    const org = e?.course.organization;
    if (!e || !org || !e.accessToken || !e.reservedUntil) return false;
    const mail = reservationReminderEmail({
      firstName: firstNameOf(e.user.name, "hola"),
      org: emailOrg(org),
      courseTitle: e.course.title,
      dueText: whenText(e.reservedUntil, now),
      url: siteHref(`/m/${e.accessToken}`),
    });
    const res = await sendEmail({
      to: e.user.email,
      ...mail,
      fromName: `${org.name} vía Avala`,
      replyTo: org.contactEmail,
    });
    return res.sent;
  } catch (err) {
    log.error("correo", "No se pudo enviar el recordatorio de la reserva", err);
    return false;
  }
}

async function certificateForEmail(code: string) {
  return db.certificate.findUnique({
    where: { code },
    select: {
      code: true,
      enrollment: {
        select: {
          user: { select: { name: true, email: true } },
          course: { select: { title: true, organization: true } },
        },
      },
    },
  });
}

/** Correo con el certificado (al emitirlo o al reenviarlo). Nunca lanza; dice si salió. */
export async function sendCertificateIssuedEmail(code: string): Promise<boolean> {
  try {
    const c = await certificateForEmail(code);
    const org = c?.enrollment.course.organization;
    if (!c || !org) return false;
    const mail = certificateIssuedEmail({
      firstName: firstNameOf(c.enrollment.user.name, "hola"),
      org: emailOrg(org),
      courseTitle: c.enrollment.course.title,
      code: c.code,
      verifyUrl: siteHref(`/v/${c.code}`),
      pdfUrl: appUrl(`/api/v1/public/certificates/${c.code}/pdf`),
    });
    const res = await sendEmail({
      to: c.enrollment.user.email,
      ...mail,
      fromName: `${org.name} vía Avala`,
      replyTo: org.contactEmail,
    });
    return res.sent;
  } catch (err) {
    log.error("correo", "No se pudo enviar el certificado", err);
    return false;
  }
}

/** Aviso de revocación. Nunca lanza. */
export async function sendCertificateRevokedEmail(code: string): Promise<boolean> {
  try {
    const c = await certificateForEmail(code);
    const org = c?.enrollment.course.organization;
    if (!c || !org) return false;
    const mail = certificateRevokedEmail({
      firstName: firstNameOf(c.enrollment.user.name, "hola"),
      org: emailOrg(org),
      courseTitle: c.enrollment.course.title,
      code: c.code,
    });
    const res = await sendEmail({
      to: c.enrollment.user.email,
      ...mail,
      fromName: `${org.name} vía Avala`,
      replyTo: org.contactEmail,
    });
    return res.sent;
  } catch (err) {
    log.error("correo", "No se pudo avisar la revocación", err);
    return false;
  }
}
