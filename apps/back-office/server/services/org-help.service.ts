import "server-only";

import { db } from "@/server/db";
import { recordAudit } from "@/server/audit";
import { requireOrgRole } from "@/server/org-access";
import {
  AuthorizationError,
  isOrgAdmin,
  requireAuth,
  staffCourseScope,
  type OrgAccess,
  type SessionContext,
} from "@/server/policies";
import { clock12, calendarDaysBetween } from "@/lib/panel-format";

/**
 * Ayuda del panel (Figma 07 · P17 consultas, P17r responder). La organización ve todas: las de
 * contenido las atiende el docente del curso; pago, certificado y otras, la organización. El docente
 * ve solo las de contenido de sus cursos (P17d).
 */

export type HelpStatus = "open" | "answered" | "closed";
export type HelpOwner = "teacher" | "org";

export interface HelpTicket {
  id: string;
  studentName: string;
  courseTitle: string;
  subject: string;
  message: string;
  owner: HelpOwner;
  createdAt: Date;
  status: HelpStatus;
  answer: string | null;
  /** P17r · Contexto */
  categoryLabel: string;
  enrollmentText: string | null;
  groupText: string | null;
  /** «Tip: el pago de Jorge está en Pagos › Por confirmar…» */
  tip: string | null;
  canAnswer: boolean;
}

const CATEGORY: Record<string, string> = {
  CONTENT: "Contenido",
  PAYMENT: "Pago",
  CERTIFICATE: "Certificado",
  OTHER: "Otra consulta",
};

function whenShort(d: Date, now: Date) {
  const days = calendarDaysBetween(d, now);
  if (days <= 0) return `hoy ${clock12(d)}`;
  if (days === 1) return `ayer ${clock12(d)}`;
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    day: "numeric",
    month: "short",
  })
    .format(d)
    .replace(/\./g, "");
}

export async function listHelpTickets(access: OrgAccess, now = new Date()): Promise<HelpTicket[]> {
  const admin = isOrgAdmin(access);
  const tickets = await db.ticket.findMany({
    where: admin
      ? { organizationId: access.organizationId }
      : {
          organizationId: access.organizationId,
          category: "CONTENT",
          course: staffCourseScope(access),
        },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
    include: {
      user: {
        select: {
          name: true,
          enrollments: {
            select: {
              courseId: true,
              status: true,
              paymentSubmittedAt: true,
              observedReason: true,
              group: { select: { name: true, scheduleLabel: true } },
            },
          },
        },
      },
      course: { select: { id: true, title: true } },
    },
  });

  return tickets.map((t) => {
    const owner: HelpOwner = t.category === "CONTENT" ? "teacher" : "org";
    const e = t.user.enrollments.find((x) => x.courseId === t.course?.id);
    const first = t.user.name.split(/\s+/)[0] ?? t.user.name;
    const enrollmentText = !e
      ? null
      : e.status === "ACTIVE"
        ? "Activa · ya entra al aula"
        : e.status === "COMPLETED"
          ? "Finalizada"
          : e.status === "OBSERVED"
            ? `Pago observado${e.observedReason ? ` · ${e.observedReason}` : ""}`
            : e.paymentSubmittedAt
              ? `Pago por confirmar · comprobante enviado ${whenShort(e.paymentSubmittedAt, now)}`
              : "Reserva sin comprobante";
    const status: HelpStatus = t.answer ? "answered" : t.status === "CLOSED" ? "closed" : "open";
    return {
      id: t.id,
      studentName: t.user.name,
      courseTitle: t.course?.title ?? "Sin curso",
      subject: t.subject,
      message: t.message,
      owner,
      createdAt: t.createdAt,
      status,
      answer: t.answer,
      categoryLabel: `${CATEGORY[t.category] ?? "Consulta"} · la atiende ${owner === "teacher" ? "el docente" : "la organización"}`,
      enrollmentText,
      groupText: e?.group
        ? [e.group.name, e.group.scheduleLabel].filter(Boolean).join(" · ")
        : null,
      tip:
        e?.status === "PENDING" && e.paymentSubmittedAt
          ? `Tip: el pago de ${first} está en Pagos › Por confirmar. Al confirmarlo, entra al aula automáticamente.`
          : e?.status === "OBSERVED"
            ? `Tip: el pago de ${first} está observado. Cuando lo corrija, aparecerá en Pagos › Por confirmar.`
            : null,
      canAnswer: admin || owner === "teacher",
    };
  });
}

/** «Marcar como resuelta» sin escribir respuesta (P17r). Mismas reglas que responder. */
export async function closeTicket(session: SessionContext | null | undefined, ticketId: string) {
  const user = requireAuth(session);
  const ticket = await db.ticket.findUnique({
    where: { id: ticketId },
    include: { course: { select: { id: true, instructorId: true } } },
  });
  if (!ticket || !ticket.organizationId)
    throw new AuthorizationError("Consulta no encontrada", 404);
  const access = await requireOrgRole(session, ticket.organizationId);
  if (!isOrgAdmin(access)) {
    if (ticket.category !== "CONTENT" || !ticket.course) {
      throw new AuthorizationError("Esta consulta la atiende la organización", 403);
    }
    const teaches =
      ticket.course.instructorId === user.id ||
      (await db.courseGroup.count({
        where: { courseId: ticket.course.id, instructorId: user.id },
      })) > 0;
    if (!teaches) throw new AuthorizationError("Esta consulta es de otro curso", 403);
  }
  await db.ticket.update({ where: { id: ticket.id }, data: { status: "CLOSED" } });
  await recordAudit({
    actorId: user.id,
    action: "CLOSE_TICKET",
    target: { type: "User", id: ticket.userId },
    organizationId: ticket.organizationId,
    metadata: { ticketId: ticket.id, category: ticket.category },
  });
}

/** Nombre de la organización (eyebrow de P17). */
export async function getOrgName(organizationId: string): Promise<string> {
  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: { name: true },
  });
  return org?.name ?? "";
}
