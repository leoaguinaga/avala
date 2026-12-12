import "server-only";

import { z } from "zod";
import { db } from "@/server/db";
import { recordAudit, recordAuditSafe } from "@/server/audit";
import { log } from "@/server/log";
import { requireOrgRole } from "@/server/org-access";
import {
  AuthorizationError,
  ORG_ADMIN_ROLES,
  assertCanEditCourse,
  assertOrgAdmin,
  isOrgAdmin,
  requireAuth,
  type OrgAccess,
  type SessionContext,
} from "@/server/policies";
import { checkStudents, type CsvCheckedRow, type CsvStudent } from "@/lib/csv-import";
import { finalScore } from "@/lib/aula-rules";
import { maskedDni } from "@/lib/panel-format";
import { paymentMethodLabel } from "@/server/services/payments.service";
import {
  INVITATION_DAYS,
  generateSecureToken,
  notifyEnrollmentActivated,
  sendInvitationEmail,
} from "@/server/services/access-email.service";

/**
 * Alumnos de la organización (Figma 07 · P16 lista, P16f ficha, P6 importar CSV, P5 acciones por
 * lote). Solo OWNER/ADMIN, salvo invitar alumnos a un curso, que también puede su dueño.
 */

const DAY = 86_400_000;

// -----------------------------------------------------------------------------
// P16 · Lista por persona
// -----------------------------------------------------------------------------

export const ORG_STUDENTS_TAB_KEYS = ["todos", "pago-pendiente", "sin-acceso"] as const;
export type OrgStudentsTab = (typeof ORG_STUDENTS_TAB_KEYS)[number];

/** Pestaña de ?vista (la página es de servidor: no puede leer las constantes del componente cliente). */
export function parseOrgStudentsTab(v: string | undefined): OrgStudentsTab {
  return ORG_STUDENTS_TAB_KEYS.find((k) => k === v) ?? "todos";
}
import { ORG_STUDENTS_PAGE } from "@/lib/org-students-page";

export { ORG_STUDENTS_PAGE };

export type PersonState = "ok" | "to-confirm" | "observed" | "reserved" | "expired";

export interface OrgStudentRow {
  userId: string;
  name: string;
  dni: string;
  /** «Trabajo seguro en altura · N1 y 1 más» */
  courses: string;
  certificates: number;
  lastAccessAt: Date | null;
  state: PersonState;
}

export interface OrgStudentsData {
  rows: OrgStudentRow[];
  total: number;
  counts: Record<OrgStudentsTab, number>;
  courseCount: number;
  groupCount: number;
  page: number;
  pages: number;
  orgName: string;
  /** Cursos no archivados con sus grupos vigentes («Invitar alumnos»). */
  inviteCourses: { id: string; title: string; groups: { id: string; label: string }[] }[];
}

type EnrollmentLite = {
  status: string;
  paymentSubmittedAt: Date | null;
  reservedUntil: Date | null;
};

/** El estado más urgente de la persona, en el orden en que la organización debe atenderlo. */
export function personState(enrollments: EnrollmentLite[], now: Date): PersonState {
  const has = (f: (e: EnrollmentLite) => boolean) => enrollments.some(f);
  if (has((e) => e.status === "PENDING" && e.paymentSubmittedAt !== null)) return "to-confirm";
  if (has((e) => e.status === "OBSERVED")) return "observed";
  if (has((e) => e.status === "ACTIVE" || e.status === "COMPLETED")) return "ok";
  if (has((e) => e.status === "PENDING" && (!e.reservedUntil || e.reservedUntil > now)))
    return "reserved";
  return "expired";
}

function tabOf(state: PersonState): OrgStudentsTab[] {
  if (state === "to-confirm" || state === "observed" || state === "reserved")
    return ["pago-pendiente"];
  if (state === "expired") return ["sin-acceso"];
  return [];
}

export async function listOrgStudents(
  access: OrgAccess,
  opts: { tab: OrgStudentsTab; q: string; page: number },
  now = new Date(),
): Promise<OrgStudentsData> {
  assertOrgAdmin(access, access.organizationId);
  const org = db.organization.findUniqueOrThrow({
    where: { id: access.organizationId },
    select: { name: true },
  });
  const inviteCourses = db.course.findMany({
    where: { organizationId: access.organizationId, archivedAt: null },
    orderBy: { title: "asc" },
    select: {
      id: true,
      title: true,
      groups: {
        where: { cancelledAt: null, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
        orderBy: { startsAt: "asc" },
        select: { id: true, name: true, scheduleLabel: true },
      },
    },
  });
  const users = await db.user.findMany({
    where: { enrollments: { some: { course: { organizationId: access.organizationId } } } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      documentType: true,
      documentNumber: true,
      enrollments: {
        where: { course: { organizationId: access.organizationId } },
        orderBy: { createdAt: "asc" },
        select: {
          status: true,
          paymentSubmittedAt: true,
          reservedUntil: true,
          lastAccessAt: true,
          courseId: true,
          groupId: true,
          course: { select: { title: true } },
          certificate: { select: { status: true } },
        },
      },
    },
  });

  const all = users.map((u) => {
    const state = personState(u.enrollments, now);
    const titles = u.enrollments.map((e) => e.course.title);
    const last = u.enrollments
      .map((e) => e.lastAccessAt)
      .filter((d): d is Date => d !== null)
      .sort((a, b) => b.getTime() - a.getTime())[0];
    const row: OrgStudentRow = {
      userId: u.id,
      name: u.name,
      dni: maskedDni(u.documentType, u.documentNumber),
      courses: titles.length > 1 ? `${titles[0]} y ${titles.length - 1} más` : (titles[0] ?? "—"),
      certificates: u.enrollments.filter((e) => e.certificate && e.certificate.status !== "REVOKED")
        .length,
      lastAccessAt: last ?? null,
      state,
    };
    return { row, tabs: tabOf(state), search: `${u.name} ${u.documentNumber ?? ""} ${u.email}` };
  });

  const counts: Record<OrgStudentsTab, number> = {
    todos: all.length,
    "pago-pendiente": all.filter((a) => a.tabs.includes("pago-pendiente")).length,
    "sin-acceso": all.filter((a) => a.tabs.includes("sin-acceso")).length,
  };
  const q = opts.q.trim().toLowerCase();
  const filtered = all.filter(
    (a) =>
      (opts.tab === "todos" || a.tabs.includes(opts.tab)) &&
      (!q || a.search.toLowerCase().includes(q)),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / ORG_STUDENTS_PAGE));
  const page = Math.min(Math.max(1, opts.page), pages);
  const enrollments = users.flatMap((u) => u.enrollments);

  return {
    rows: filtered
      .slice((page - 1) * ORG_STUDENTS_PAGE, page * ORG_STUDENTS_PAGE)
      .map((a) => a.row),
    total: filtered.length,
    counts,
    courseCount: new Set(enrollments.map((e) => e.courseId)).size,
    groupCount: new Set(enrollments.map((e) => e.groupId).filter(Boolean)).size,
    page,
    pages,
    orgName: (await org).name,
    inviteCourses: (await inviteCourses).map((c) => ({
      id: c.id,
      title: c.title,
      groups: c.groups.map((g) => ({
        id: g.id,
        label: g.scheduleLabel ? `${g.name} · ${g.scheduleLabel}` : g.name,
      })),
    })),
  };
}

// -----------------------------------------------------------------------------
// P16f · Ficha del alumno
// -----------------------------------------------------------------------------

export type FileEnrollmentState =
  "in_progress" | "finished" | "to-confirm" | "observed" | "reserved" | "expired";

export interface StudentFile {
  userId: string;
  name: string;
  /** «DNI 70125821 · rosa.quispe@gmail.com · 987 111 222» (la organización ve el documento). */
  contact: string;
  enrollments: {
    id: string;
    courseTitle: string;
    /** «Grupo enero · Carlos Mendoza · avance 50 %» */
    detail: string;
    state: FileEnrollmentState;
  }[];
  payments: {
    enrollmentId: string;
    /** «S/ 180.00 · Yape · op. 04582193» */
    title: string;
    /** «8 dic 2026 · recibo R-000143» */
    detail: string;
    state: "confirmed" | "to-confirm" | "observed";
    receiptNumber: string | null;
  }[];
  certificates: { code: string; detail: string; state: "VALID" | "EXPIRED" | "REVOKED" }[];
  /** Cursos publicados donde aún no está matriculado (para «Matricular en otro curso»). */
  otherCourses: { id: string; title: string; groups: { id: string; label: string }[] }[];
  /** Matrícula activa más reciente: a ella se reenvía el acceso. */
  resendEnrollmentId: string | null;
}

const LONG = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const dayText = (d: Date) => LONG.format(d).replace(/\./g, "").replace(/ de /g, " ");

function phoneText(p: string | null) {
  if (!p) return null;
  const d = p.replace(/\D/g, "").replace(/^51(?=\d{9}$)/, "");
  return d.length === 9 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : p;
}

export async function getStudentFile(
  access: OrgAccess,
  userId: string,
  now = new Date(),
): Promise<StudentFile | null> {
  assertOrgAdmin(access, access.organizationId);
  const user = await db.user.findFirst({
    where: {
      id: userId,
      enrollments: { some: { course: { organizationId: access.organizationId } } },
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      documentType: true,
      documentNumber: true,
      enrollments: {
        where: { course: { organizationId: access.organizationId } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          courseId: true,
          paymentMethod: true,
          paymentOperationCode: true,
          paymentSubmittedAt: true,
          paymentAmountReceived: true,
          reservedUntil: true,
          activatedAt: true,
          receiptNumber: true,
          lastAccessAt: true,
          course: {
            select: {
              title: true,
              pricePen: true,
              instructor: { select: { name: true } },
              modules: { select: { lessons: { select: { id: true, kind: true } } } },
              assessments: { select: { id: true, kind: true, passingScore: true } },
            },
          },
          group: { select: { name: true, pricePen: true, instructor: { select: { name: true } } } },
          progress: { select: { lessonId: true } },
          submissions: { select: { assessmentId: true, score: true, status: true } },
          certificate: {
            select: { code: true, status: true, issuedAt: true, expiresAt: true, revokedAt: true },
          },
        },
      },
    },
  });
  if (!user) return null;

  const enrollments: StudentFile["enrollments"] = user.enrollments.map((e) => {
    const lessons = e.course.modules.flatMap((m) => m.lessons).filter((l) => l.kind !== "LIVE");
    const done = new Set(e.progress.map((p) => p.lessonId));
    const percent = lessons.length
      ? Math.round((lessons.filter((l) => done.has(l.id)).length / lessons.length) * 100)
      : 0;
    const teacher = e.group?.instructor?.name ?? e.course.instructor?.name;
    const grade = finalScore(e.course.assessments, e.submissions);
    const state: FileEnrollmentState =
      e.status === "COMPLETED"
        ? "finished"
        : e.status === "ACTIVE"
          ? "in_progress"
          : e.status === "OBSERVED"
            ? "observed"
            : e.paymentSubmittedAt
              ? "to-confirm"
              : e.reservedUntil && e.reservedUntil < now
                ? "expired"
                : "reserved";
    const tail =
      state === "finished"
        ? grade != null
          ? `nota final ${grade}/20`
          : "finalizado"
        : state === "in_progress"
          ? `avance ${percent} %`
          : null;
    return {
      id: e.id,
      courseTitle: e.course.title,
      detail: [e.group?.name ?? "Sin grupo", state === "in_progress" ? teacher : null, tail]
        .filter(Boolean)
        .join(" · "),
      state,
    };
  });

  const payments: StudentFile["payments"] = user.enrollments
    .filter((e) => e.paymentSubmittedAt || e.receiptNumber)
    .map((e) => {
      const amount = e.paymentAmountReceived ?? e.group?.pricePen ?? e.course.pricePen;
      const parts = [
        amount != null ? `S/ ${Number(amount).toFixed(2)}` : null,
        paymentMethodLabel(e.paymentMethod),
        e.paymentOperationCode ? `op. ${e.paymentOperationCode}` : null,
      ].filter(Boolean);
      const date = e.activatedAt ?? e.paymentSubmittedAt;
      return {
        enrollmentId: e.id,
        title: parts.join(" · "),
        detail: [
          date ? dayText(date) : null,
          e.receiptNumber ? `recibo ${e.receiptNumber}` : e.course.title,
        ]
          .filter(Boolean)
          .join(" · "),
        state:
          e.status === "ACTIVE" || e.status === "COMPLETED"
            ? ("confirmed" as const)
            : e.status === "OBSERVED"
              ? ("observed" as const)
              : ("to-confirm" as const),
        receiptNumber: e.receiptNumber,
      };
    });

  const certificates: StudentFile["certificates"] = user.enrollments
    .filter((e) => e.certificate)
    .map((e) => {
      const c = e.certificate!;
      const state =
        c.status === "REVOKED" || c.revokedAt
          ? ("REVOKED" as const)
          : c.expiresAt && c.expiresAt < now
            ? ("EXPIRED" as const)
            : ("VALID" as const);
      return {
        code: c.code,
        detail: `${e.course.title} · emitido el ${dayText(c.issuedAt)}`,
        state,
      };
    });

  const enrolledIds = new Set(user.enrollments.map((e) => e.courseId));
  const courses = await db.course.findMany({
    where: {
      organizationId: access.organizationId,
      published: true,
      archivedAt: null,
      id: { notIn: [...enrolledIds] },
    },
    orderBy: { title: "asc" },
    select: {
      id: true,
      title: true,
      groups: {
        where: { cancelledAt: null, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
        orderBy: { startsAt: "asc" },
        select: { id: true, name: true, scheduleLabel: true },
      },
    },
  });

  const contact = [
    user.documentNumber
      ? `${user.documentType === "CE" ? "CE" : "DNI"} ${user.documentNumber}`
      : null,
    user.email,
    phoneText(user.phone),
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    userId: user.id,
    name: user.name,
    contact,
    enrollments,
    payments,
    certificates,
    otherCourses: courses.map((c) => ({
      id: c.id,
      title: c.title,
      groups: c.groups.map((g) => ({
        id: g.id,
        label: g.scheduleLabel ? `${g.name} · ${g.scheduleLabel}` : g.name,
      })),
    })),
    resendEnrollmentId:
      user.enrollments.find((e) => e.status === "ACTIVE" || e.status === "COMPLETED")?.id ?? null,
  };
}

/** «Reenviar acceso»: correo con el enlace al aula (o una invitación nueva si no tiene contraseña). */
export async function resendStudentAccess(
  session: SessionContext | null | undefined,
  enrollmentId: string,
) {
  const user = requireAuth(session);
  const e = await db.enrollment.findUnique({
    where: { id: enrollmentId },
    select: { id: true, status: true, course: { select: { organizationId: true } } },
  });
  if (!e) throw new AuthorizationError("Matrícula no encontrada", 404);
  await requireOrgRole(session, e.course.organizationId, ORG_ADMIN_ROLES);
  if (e.status !== "ACTIVE" && e.status !== "COMPLETED") {
    throw new AuthorizationError("Primero confirma su pago en Pagos", 400);
  }
  const outcome = await notifyEnrollmentActivated(e.id);
  if (outcome === "failed") throw new AuthorizationError("No se pudo enviar el correo", 502);
  await recordAuditSafe({
    actorId: user.id,
    action: "RESEND_ACCESS",
    target: { type: "Enrollment", id: e.id },
    organizationId: e.course.organizationId,
    metadata: { outcome },
  });
  return outcome;
}

/** «Matricular en otro curso»: matrícula activa sin pago (la organización ya lo cobró o lo becó). */
export async function enrollInCourse(
  session: SessionContext | null | undefined,
  userId: string,
  courseId: string,
  groupId: string | null,
) {
  const actor = requireAuth(session);
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true, title: true, organizationId: true },
  });
  if (!course) throw new AuthorizationError("Curso no encontrado", 404);
  const access = await requireOrgRole(session, course.organizationId, ORG_ADMIN_ROLES);
  assertOrgAdmin(access, course.organizationId);
  const isStudent = await db.enrollment.count({
    where: { userId, course: { organizationId: course.organizationId } },
  });
  if (!isStudent) throw new AuthorizationError("Alumno no encontrado", 404);
  if (groupId) {
    const g = await db.courseGroup.count({ where: { id: groupId, courseId: course.id } });
    if (!g) throw new AuthorizationError("El grupo no es de este curso", 400);
  }
  const exists = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId: course.id } },
    select: { id: true },
  });
  if (exists) throw new AuthorizationError("Ya está matriculado en ese curso", 400);

  const now = new Date();
  const enrollment = await db.$transaction(async (tx) => {
    const e = await tx.enrollment.create({
      data: { userId, courseId: course.id, groupId, status: "ACTIVE", activatedAt: now },
    });
    await tx.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: course.organizationId, userId } },
      create: { organizationId: course.organizationId, userId, role: "STUDENT" },
      update: {},
    });
    await recordAudit(
      {
        actorId: actor.id,
        action: "ENROLL_BY_ORG",
        target: { type: "Enrollment", id: e.id },
        organizationId: course.organizationId,
        metadata: { userId, courseId: course.id, courseTitle: course.title, groupId },
      },
      tx,
    );
    return e;
  });
  await notifyEnrollmentActivated(enrollment.id, now);
  return enrollment;
}

// -----------------------------------------------------------------------------
// P6 · Importar alumnos (CSV) e «Invitar alumnos»
// -----------------------------------------------------------------------------

async function invitableCourse(session: SessionContext | null | undefined, courseId: string) {
  requireAuth(session);
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true, title: true, organizationId: true, instructorId: true },
  });
  if (!course) throw new AuthorizationError("Curso no encontrado", 404);
  const access = await requireOrgRole(session, course.organizationId);
  const user = assertCanEditCourse(access, course);
  return { course, access, user };
}

/** Correos y DNI de quienes ya están en el curso (matriculados o con invitación pendiente). */
async function takenInCourse(courseId: string, now: Date) {
  const [enrolled, invited] = await Promise.all([
    db.enrollment.findMany({
      where: { courseId },
      select: { user: { select: { email: true, documentNumber: true } } },
    }),
    db.invitation.findMany({
      where: { courseId, role: "STUDENT", acceptedAt: null, expiresAt: { gt: now } },
      select: { email: true, documentNumber: true },
    }),
  ]);
  const emails = new Set<string>();
  const dnis = new Set<string>();
  for (const { email, documentNumber } of [...enrolled.map((e) => e.user), ...invited]) {
    emails.add(email.toLowerCase());
    if (documentNumber) dnis.add(documentNumber);
  }
  return { emails, dnis };
}

const studentRowSchema = z.object({
  row: z.number().int(),
  name: z.string().max(120),
  dni: z.string().max(20),
  email: z.string().max(160),
  phone: z.string().max(20),
});

/** Revisión (paso 2): valida las filas contra el curso. No escribe nada. */
export async function previewStudentImport(
  session: SessionContext | null | undefined,
  courseId: string,
  rows: unknown,
): Promise<CsvCheckedRow[]> {
  const { course } = await invitableCourse(session, courseId);
  const parsed = z.array(studentRowSchema).max(500).parse(rows) as CsvStudent[];
  return checkStudents(parsed, await takenInCourse(course.id, new Date()));
}

/**
 * Invita a las filas válidas (paso 3): una invitación por alumno con su grupo; al aceptarla queda
 * matriculado. Las filas con error se descartan. Devuelve cuántas se crearon y cuántos correos salieron.
 */
export async function importStudents(
  session: SessionContext | null | undefined,
  courseId: string,
  groupId: string | null,
  rows: unknown,
) {
  const { course, user } = await invitableCourse(session, courseId);
  if (groupId) {
    const g = await db.courseGroup.count({
      where: { id: groupId, courseId: course.id, cancelledAt: null },
    });
    if (!g) throw new AuthorizationError("El grupo no es de este curso", 400);
  }
  const now = new Date();
  const parsed = z.array(studentRowSchema).max(500).parse(rows) as CsvStudent[];
  const checked = checkStudents(parsed, await takenInCourse(course.id, now));
  const valid = checked.filter((r) => r.result.ok);
  if (valid.length === 0) throw new AuthorizationError("No hay alumnos válidos para invitar", 400);

  const expiresAt = new Date(now.getTime() + INVITATION_DAYS * DAY);
  const created = await db.$transaction(async (tx) => {
    const ids: string[] = [];
    for (const r of valid) {
      const inv = await tx.invitation.create({
        data: {
          token: generateSecureToken(),
          email: r.email,
          name: r.name,
          documentNumber: r.dni || null,
          role: "STUDENT",
          organizationId: course.organizationId,
          courseId: course.id,
          groupId,
          expiresAt,
        },
        select: { id: true },
      });
      ids.push(inv.id);
    }
    await recordAudit(
      {
        actorId: user.id,
        action: "IMPORT_STUDENTS",
        target: { type: "Course", id: course.id },
        organizationId: course.organizationId,
        metadata: { groupId, invited: ids.length, skipped: checked.length - valid.length },
      },
      tx,
    );
    return ids;
  });

  let sent = 0;
  for (const id of created) {
    try {
      if (await sendInvitationEmail(id)) sent++;
    } catch (err) {
      log.error("correo", "No se pudo enviar la invitación del alumno", err, { invitationId: id });
    }
  }
  return { invited: created.length, sent, skipped: checked.length - valid.length };
}

// -----------------------------------------------------------------------------
// P5 · Acciones por lote: reenviar invitación y exportar
// -----------------------------------------------------------------------------

/**
 * «Reenviar invitación» a lo seleccionado: a los invitados, la invitación (con enlace nuevo si
 * venció); a los matriculados, el acceso al aula.
 */
export async function resendInvitations(
  session: SessionContext | null | undefined,
  courseId: string,
  ids: { enrollments: string[]; invitations: string[] },
) {
  const { course, user } = await invitableCourse(session, courseId);
  const now = new Date();
  let sent = 0;
  const invitations = await db.invitation.findMany({
    where: { id: { in: ids.invitations }, courseId: course.id, acceptedAt: null },
    select: { id: true, expiresAt: true },
  });
  for (const inv of invitations) {
    if (inv.expiresAt <= now) {
      await db.invitation.update({
        where: { id: inv.id },
        data: {
          token: generateSecureToken(),
          expiresAt: new Date(now.getTime() + INVITATION_DAYS * DAY),
        },
      });
    }
    if (await sendInvitationEmail(inv.id)) sent++;
  }
  const enrollments = await db.enrollment.findMany({
    where: {
      id: { in: ids.enrollments },
      courseId: course.id,
      status: { in: ["ACTIVE", "COMPLETED"] },
    },
    select: { id: true },
  });
  for (const e of enrollments) {
    if ((await notifyEnrollmentActivated(e.id, now)) !== "failed") sent++;
  }
  await recordAuditSafe({
    actorId: user.id,
    action: "RESEND_INVITATIONS",
    target: { type: "Course", id: course.id },
    organizationId: course.organizationId,
    metadata: { invitations: invitations.length, enrollments: enrollments.length, sent },
  });
  return { sent, total: invitations.length + enrollments.length };
}

/** ¿Quien entra puede invitar alumnos a este curso? La organización o el dueño del contenido. */
export function canInviteStudents(access: OrgAccess, course: { instructorId: string }) {
  return isOrgAdmin(access) || course.instructorId === access.user.id;
}
