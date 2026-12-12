import "server-only";

import { cache } from "react";

import { db } from "@/server/db";
import { getTeamCounts } from "@/server/services/team.service";
import {
  AuthorizationError,
  isOrgAdmin,
  staffCourseScope,
  staffEnrollmentScope,
  type OrgAccess,
} from "@/server/policies";
import { orgInitials } from "@/lib/org-initials";
import { maskedDni } from "@/lib/panel-format";
import { BLOCK_NOUN, blockWindows, currentBlockIndex, type BlockLabel } from "@/lib/block-schedule";
import { courseReadiness, type ReadinessItem } from "@/lib/course-readiness";
import type { ResourceKind } from "@/lib/resource-links";
import { cleanRichDoc, richDocFromText, type RichDoc } from "@/lib/rich-doc";
import { paymentsToConfirmWhere } from "@/server/services/payments.service";

/**
 * Lecturas del panel docente (plan 004 §4, Figma 07: P1d, P2d, P3, P4, P5d, P7, P16d, P17d, P18).
 * Todo se filtra con `staffCourseScope` / `staffEnrollmentScope`: el docente solo ve sus cursos y
 * grupos; la organización, todo lo suyo.
 */

const DAY = 86_400_000;
const NO_PROGRESS_DAYS = 7;

// -----------------------------------------------------------------------------
// Barra lateral
// -----------------------------------------------------------------------------

export interface PanelShellData {
  org: { name: string; initials: string; accentColor: string; logoUrl: string | null };
  userName: string;
  roleLabel: string;
  isOrgAdmin: boolean;
  /** Docente: entregas por calificar. Organización: pagos + entregas + certificados por emitir. */
  pendingCount: number;
  /** Solo la organización: pagos enviados que esperan confirmación. */
  paymentsCount: number;
  /** Entregas por calificar (las filas del skeleton de Pendientes). */
  toGradeCount: number;
  /** Solo la organización: reservas sin comprobante (filas del skeleton de Pagos). */
  reservationsCount: number;
  /** Solo la organización: certificados emitidos y revocados (filas del skeleton de Certificados). */
  certificates: { toIssue: number; issued: number; revoked: number };
  /** Propietario de la organización (Configuración muestra «Solo el propietario»). */
  isOwner: boolean;
  /** Solo la organización: firmantes (filas del skeleton de Configuración · Certificados). */
  signersCount: number;
  /** Solo la organización: miembros del equipo e invitaciones pendientes (Equipo, P15). */
  team: { members: number; invites: number };
  courseCounts: { published: number; draft: number };
  /** Ayuda (organización): consultas listadas (máx. 200) y abiertas. */
  tickets: { total: number; open: number };
  /** Alumnos (organización): personas con alguna matrícula en la organización. */
  studentsTotal: number;
  /**
   * canEdit: misma regla que requirePanelCourse (lo usan los skeletons de la ficha).
   * teaches: lo dicta quien entra (la organización solo lista esos en «Mis cursos · también enseña»).
   */
  courses: {
    slug: string;
    title: string;
    canEdit: boolean;
    teaches: boolean;
    /** Tareas y quizzes (sin el examen): filas de «Tareas obligatorias» en Certificado. */
    certItems: number;
    /** Cabecera de la ficha: estado y botón Publicar/Despublicar. */
    published: boolean;
    /** Grupos: ediciones y filas de «Todos los grupos» (alumnos e invitaciones) para el dueño. */
    editions: number;
    groupRows: number;
    blocks: number;
  }[];
}

const ROLE_LABEL: Record<OrgAccess["role"], string> = {
  OWNER: "Propietario",
  ADMIN: "Administrador",
  INSTRUCTOR: "Docente",
  STUDENT: "Alumno",
};

export async function getPanelShell(access: OrgAccess): Promise<PanelShellData> {
  const admin = isOrgAdmin(access);
  const [
    org,
    courses,
    toGradeCount,
    paymentsCount,
    certificatesCount,
    reservationsCount,
    issuedCount,
    revokedCount,
    signersCount,
    team,
    ticketsTotal,
    ticketsOpen,
    studentsTotal,
  ] = await Promise.all([
    db.organization.findUniqueOrThrow({
      where: { id: access.organizationId },
      select: { name: true, initials: true, accentColor: true, logoUrl: true },
    }),
    db.course.findMany({
      where: { ...staffCourseScope(access), archivedAt: null },
      select: {
        slug: true,
        title: true,
        instructorId: true,
        published: true,
        _count: {
          select: {
            assessments: { where: { kind: { not: "EXAM" } } },
            modules: true,
            groups: { where: { cancelledAt: null } },
            enrollments: {
              where: { status: { in: ["ACTIVE", "COMPLETED", "PENDING", "OBSERVED"] } },
            },
            invitations: { where: { role: "STUDENT", acceptedAt: null } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.submission.count({
      where: { status: "PENDING", enrollment: staffEnrollmentScope(access) },
    }),
    admin ? db.enrollment.count({ where: paymentsToConfirmWhere(access) }) : 0,
    admin
      ? db.enrollment.count({
          where: {
            course: { organizationId: access.organizationId },
            status: "COMPLETED",
            certificate: { is: null },
          },
        })
      : 0,
    admin
      ? db.enrollment.count({
          where: {
            course: { organizationId: access.organizationId },
            status: "PENDING",
            paymentSubmittedAt: null,
          },
        })
      : 0,
    admin
      ? db.certificate.count({
          where: { enrollment: { course: { organizationId: access.organizationId } } },
        })
      : 0,
    admin
      ? db.certificate.count({
          where: {
            status: "REVOKED",
            enrollment: { course: { organizationId: access.organizationId } },
          },
        })
      : 0,
    admin ? db.orgSigner.count({ where: { organizationId: access.organizationId } }) : 0,
    admin ? getTeamCounts(access) : { members: 0, invites: 0 },
    admin ? db.ticket.count({ where: { organizationId: access.organizationId } }) : 0,
    admin
      ? db.ticket.count({
          where: { organizationId: access.organizationId, status: "OPEN", answer: null },
        })
      : 0,
    admin
      ? db.user.count({
          where: {
            enrollments: { some: { course: { organizationId: access.organizationId } } },
          },
        })
      : 0,
  ]);

  return {
    org: {
      name: org.name,
      initials: orgInitials(org.name, org.initials),
      accentColor: org.accentColor || "#2a2a28",
      logoUrl: org.logoUrl,
    },
    // El nombre llega con la sesión (Better Auth lo lee del usuario en cada petición).
    userName: access.user.name || "Docente",
    roleLabel: ROLE_LABEL[access.role],
    isOrgAdmin: admin,
    pendingCount: toGradeCount + paymentsCount + certificatesCount,
    paymentsCount,
    toGradeCount,
    reservationsCount,
    certificates: { toIssue: certificatesCount, issued: issuedCount, revoked: revokedCount },
    isOwner: access.role === "OWNER",
    signersCount,
    team,
    tickets: { total: Math.min(ticketsTotal, 200), open: ticketsOpen },
    studentsTotal,
    courseCounts: {
      published: courses.filter((c) => c.published).length,
      draft: courses.filter((c) => !c.published).length,
    },
    courses: courses.map((c) => ({
      slug: c.slug,
      title: c.title,
      canEdit: admin || (access.role === "INSTRUCTOR" && c.instructorId === access.user.id),
      teaches: c.instructorId === access.user.id,
      certItems: c._count.assessments,
      published: c.published,
      editions: c._count.groups,
      groupRows: c._count.enrollments + c._count.invitations,
      blocks: c._count.modules,
    })),
  };
}

// -----------------------------------------------------------------------------
// P1d · Pendientes
// -----------------------------------------------------------------------------

export interface PendingSubmissionRow {
  id: string;
  studentName: string;
  studentDni: string;
  assessmentTitle: string;
  courseTitle: string;
  submittedAt: Date;
}

export interface PendientesData {
  toGrade: PendingSubmissionRow[];
  toGradeCount: number;
  oldestSubmittedAt: Date | null;
  liveThisWeek: number;
  nextLive: Date | null;
  noProgressCount: number;
}

function startOfWeek(now: Date): Date {
  // Lunes 00:00 en Lima (UTC-5, sin horario de verano).
  const lima = new Date(now.getTime() - 5 * 3600_000);
  const dow = (lima.getUTCDay() + 6) % 7;
  const monday = Date.UTC(lima.getUTCFullYear(), lima.getUTCMonth(), lima.getUTCDate() - dow);
  return new Date(monday + 5 * 3600_000);
}

export async function pendingSubmissions(access: OrgAccess, take?: number) {
  return db.submission.findMany({
    where: { status: "PENDING", enrollment: staffEnrollmentScope(access) },
    orderBy: { submittedAt: "asc" },
    take,
    include: {
      assessment: { select: { title: true, course: { select: { title: true } } } },
      enrollment: {
        select: { user: { select: { name: true, documentType: true, documentNumber: true } } },
      },
    },
  });
}

export function toPendingRow(s: Awaited<ReturnType<typeof pendingSubmissions>>[number]) {
  return {
    id: s.id,
    studentName: s.enrollment.user.name,
    studentDni: maskedDni(s.enrollment.user.documentType, s.enrollment.user.documentNumber),
    assessmentTitle: s.assessment.title,
    courseTitle: s.assessment.course.title,
    submittedAt: s.submittedAt,
  };
}

export async function getPendientes(access: OrgAccess, now = new Date()): Promise<PendientesData> {
  const weekStart = startOfWeek(now);
  const weekEnd = new Date(weekStart.getTime() + 7 * DAY);
  const staleBefore = new Date(now.getTime() - NO_PROGRESS_DAYS * DAY);

  const [toGrade, toGradeCount, lives, noProgressCount] = await Promise.all([
    pendingSubmissions(access, 8),
    db.submission.count({
      where: { status: "PENDING", enrollment: staffEnrollmentScope(access) },
    }),
    db.lesson.findMany({
      where: {
        kind: "LIVE",
        startsAt: { gte: weekStart, lt: weekEnd },
        module: { course: staffCourseScope(access) },
      },
      select: { startsAt: true },
      orderBy: { startsAt: "asc" },
    }),
    db.enrollment.count({
      where: {
        AND: [
          staffEnrollmentScope(access),
          { status: "ACTIVE" },
          { OR: [{ lastAccessAt: null }, { lastAccessAt: { lt: staleBefore } }] },
        ],
      },
    }),
  ]);

  return {
    toGrade: toGrade.map(toPendingRow),
    toGradeCount,
    oldestSubmittedAt: toGrade[0]?.submittedAt ?? null,
    liveThisWeek: lives.length,
    nextLive: lives.find((l) => l.startsAt && l.startsAt >= now)?.startsAt ?? null,
    noProgressCount,
  };
}

// -----------------------------------------------------------------------------
// P2d · Mis cursos
// -----------------------------------------------------------------------------

export type CourseState = "published" | "draft" | "archived";

export interface MyCourseRow {
  slug: string;
  title: string;
  hours: number;
  lessons: number;
  students: number;
  avgProgress: number;
  certificates: number;
  state: CourseState;
}

export async function listMyCourses(access: OrgAccess): Promise<MyCourseRow[]> {
  const courses = await db.course.findMany({
    where: staffCourseScope(access),
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      slug: true,
      title: true,
      hours: true,
      published: true,
      archivedAt: true,
      modules: { select: { _count: { select: { lessons: true } } } },
      enrollments: {
        where: { status: { in: ["ACTIVE", "COMPLETED"] } },
        select: {
          _count: { select: { progress: true } },
          certificate: { select: { status: true } },
        },
      },
    },
  });

  return courses.map((c) => {
    const lessons = c.modules.reduce((n, m) => n + m._count.lessons, 0);
    const students = c.enrollments.length;
    const done = c.enrollments.reduce((n, e) => n + e._count.progress, 0);
    return {
      slug: c.slug,
      title: c.title,
      hours: c.hours,
      lessons,
      students,
      avgProgress:
        students > 0 && lessons > 0 ? Math.round((done / (students * lessons)) * 100) : 0,
      certificates: c.enrollments.filter((e) => e.certificate && e.certificate.status !== "REVOKED")
        .length,
      state: c.archivedAt ? "archived" : c.published ? "published" : "draft",
    };
  });
}

// -----------------------------------------------------------------------------
// Curso (cabecera y pestañas de P3, P4, P5d)
// -----------------------------------------------------------------------------

/** Curso visible para quien está en el panel; 404 si no existe o no es suyo. */
export async function requireVisibleCourse(access: OrgAccess, slug: string) {
  const course = await db.course.findFirst({
    where: { slug, ...staffCourseScope(access) },
    select: {
      id: true,
      slug: true,
      title: true,
      summary: true,
      category: true,
      level: true,
      hours: true,
      pricePen: true,
      modality: true,
      published: true,
      archivedAt: true,
      blockLabel: true,
      instructorId: true,
      organizationId: true,
      certRequireLessons: true,
      certRequireQuizzes: true,
      certRequireTasks: true,
      certRequireExam: true,
      instructor: { select: { name: true } },
      _count: { select: { groups: true } },
    },
  });
  if (!course) throw new AuthorizationError("Curso no encontrado", 404);
  const canEdit =
    isOrgAdmin(access) || (access.role === "INSTRUCTOR" && course.instructorId === access.user.id);
  return { ...course, canEdit };
}

export type VisibleCourse = Awaited<ReturnType<typeof requireVisibleCourse>>;

export interface BuilderResource {
  id: string;
  kind: ResourceKind;
  title: string;
  url: string | null;
  description: string | null;
  startsAt: string | null;
  order: number;
  /** Sesión del bloque (plan 006); null = la última. */
  sessionId: string | null;
}

export interface BuilderAssessment {
  id: string;
  kind: "EXAM" | "QUIZ" | "TASK";
  title: string;
  description: string | null;
  required: boolean;
  passingScore: number;
  sessionId: string | null;
}

export interface BuilderBlock {
  id: string;
  title: string;
  order: number;
  /** Sesiones del bloque (plan 006). Vacío = el bloque es una sola sesión. */
  sessions: { id: string; title: string }[];
  resources: BuilderResource[];
  assessments: BuilderAssessment[];
}

export type { ReadinessItem } from "@/lib/course-readiness";

export interface BuilderData {
  blocks: BuilderBlock[];
  resourceCount: number;
  assessmentCount: number;
  readiness: ReadinessItem[];
}

export async function getCourseContent(course: VisibleCourse): Promise<BuilderData> {
  const [modules, assessments, groups, signers] = await Promise.all([
    db.module.findMany({
      where: { courseId: course.id },
      orderBy: { order: "asc" },
      include: {
        lessons: { orderBy: { order: "asc" } },
        sessions: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
      },
    }),
    db.assessment.findMany({
      where: { courseId: course.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        kind: true,
        title: true,
        description: true,
        required: true,
        passingScore: true,
        moduleId: true,
        sessionId: true,
      },
    }),
    db.courseGroup.count({ where: { courseId: course.id, cancelledAt: null } }),
    db.orgSigner.count({
      where: { organizationId: course.organizationId, signatureKey: { not: null } },
    }),
  ]);

  const blocks: BuilderBlock[] = modules.map((m) => ({
    id: m.id,
    title: m.title,
    order: m.order,
    sessions: m.sessions.map((x) => ({ id: x.id, title: x.title })),
    resources: m.lessons.map((l) => ({
      id: l.id,
      kind: l.kind as ResourceKind,
      title: l.title,
      url: l.url,
      description: l.description,
      startsAt: l.startsAt?.toISOString() ?? null,
      order: l.order,
      sessionId: l.sessionId,
    })),
    assessments: assessments
      .filter((a) => a.moduleId === m.id)
      .map((a) => ({
        id: a.id,
        kind: a.kind,
        title: a.title,
        description: a.description,
        required: a.required,
        passingScore: a.passingScore,
        sessionId: a.sessionId,
      })),
  }));

  const resourceCount = blocks.reduce((n, b) => n + b.resources.length, 0);
  const readiness = courseReadiness({
    slug: course.slug,
    title: course.title,
    summary: course.summary,
    pricePen: course.pricePen != null ? Number(course.pricePen) : null,
    blockNoun: BLOCK_NOUN[course.blockLabel].one.toLowerCase(),
    resourceCount,
    assessmentCount: assessments.length,
    groupCount: groups,
    hasExam: assessments.some((a) => a.kind === "EXAM"),
    signedSigners: signers,
  });

  return { blocks, resourceCount, assessmentCount: assessments.length, readiness };
}

// -----------------------------------------------------------------------------
// P4 · Evaluaciones
// -----------------------------------------------------------------------------

export interface EvaluationsData {
  exam: {
    id: string;
    title: string;
    passingScore: number;
    maxAttempts: number | null;
    timeLimitMin: number | null;
    cooldownHours: number | null;
    questionsPerAttempt: number | null;
  } | null;
  quizzes: { id: string; title: string; passingScore: number; blockTitle: string | null }[];
  tasks: {
    id: string;
    title: string;
    description: string | null;
    passingScore: number;
    dueDays: number | null;
    required: boolean;
  }[];
  blocks: { id: string; title: string }[];
}

export async function getCourseEvaluations(course: VisibleCourse): Promise<EvaluationsData> {
  const [assessments, blocks] = await Promise.all([
    db.assessment.findMany({
      where: { courseId: course.id },
      orderBy: { createdAt: "asc" },
      include: { module: { select: { title: true } } },
    }),
    db.module.findMany({
      where: { courseId: course.id },
      orderBy: { order: "asc" },
      select: { id: true, title: true },
    }),
  ]);
  const exam = assessments.find((a) => a.kind === "EXAM");
  return {
    exam: exam
      ? {
          id: exam.id,
          title: exam.title,
          passingScore: exam.passingScore,
          maxAttempts: exam.maxAttempts,
          timeLimitMin: exam.timeLimitMin,
          cooldownHours: exam.cooldownHours,
          questionsPerAttempt: exam.questionsPerAttempt,
        }
      : null,
    quizzes: assessments
      .filter((a) => a.kind === "QUIZ")
      .map((a) => ({
        id: a.id,
        title: a.title,
        passingScore: a.passingScore,
        blockTitle: a.module?.title ?? null,
      })),
    tasks: assessments
      .filter((a) => a.kind === "TASK")
      .map((a) => ({
        id: a.id,
        title: a.title,
        description: a.description,
        passingScore: a.passingScore,
        dueDays: a.dueDays,
        required: a.required,
      })),
    blocks,
  };
}

// -----------------------------------------------------------------------------
// P5d · Alumnos del curso por grupo
// -----------------------------------------------------------------------------

/**
 * Estado del alumno en el curso. `invited`: matriculado que aún no entra («Sin empezar»);
 * `to_confirm`: pago por confirmar u observado; `invitation`: invitado que aún no acepta («Invitada»).
 * Los dos últimos solo los ve quien puede invitar (organización o dueño del contenido, P5).
 */
export type StudentState =
  "in_progress" | "finished" | "failed" | "invited" | "to_confirm" | "invitation";

export interface GroupOption {
  id: string;
  name: string;
  scheduleLabel: string | null;
  label: string;
}

export interface StudentRow {
  /** Id de la matrícula, o de la invitación si `kind` es «invitation». */
  enrollmentId: string;
  kind: "enrollment" | "invitation";
  name: string;
  dni: string;
  email: string;
  /** Nota del examen final (P5 «Examen»), o null. */
  examScore: number | null;
  courseTitle?: string;
  groupName?: string | null;
  state: StudentState;
  progress: number;
  grade: number | null;
  lastAccessAt: Date | null;
}

/** Grupos del curso que puede ver: la organización y el dueño del contenido, todos; el docente de grupo, los suyos. */
export async function visibleGroups(access: OrgAccess, course: VisibleCourse) {
  const all = isOrgAdmin(access) || course.instructorId === access.user.id;
  const groups = await db.courseGroup.findMany({
    where: {
      courseId: course.id,
      cancelledAt: null,
      ...(all ? {} : { instructorId: access.user.id }),
    },
    orderBy: { startsAt: "asc" },
    select: { id: true, name: true, scheduleLabel: true, startsAt: true, endsAt: true },
  });
  return groups;
}

function stateOf(e: {
  status: string;
  lastAccessAt: Date | null;
  submissions: { status: string; score: number | null }[];
}): StudentState {
  const graded = e.submissions.filter((s) => s.score != null);
  if (e.status === "PENDING" || e.status === "OBSERVED") return "to_confirm";
  if (e.status === "COMPLETED") return "finished";
  if (graded.length > 0 && graded.every((s) => s.status === "REJECTED")) return "failed";
  if (!e.lastAccessAt) return "invited";
  return "in_progress";
}

const enrollmentRowSelect = {
  id: true,
  status: true,
  lastAccessAt: true,
  user: { select: { name: true, email: true, documentType: true, documentNumber: true } },
  course: {
    select: { title: true, modules: { select: { _count: { select: { lessons: true } } } } },
  },
  group: { select: { name: true } },
  _count: { select: { progress: true } },
  submissions: {
    select: { status: true, score: true, gradedAt: true, assessment: { select: { kind: true } } },
  },
} as const;

type EnrollmentRowRecord = {
  id: string;
  status: string;
  lastAccessAt: Date | null;
  user: { name: string; email: string; documentType: string | null; documentNumber: string | null };
  course: { title: string; modules: { _count: { lessons: number } }[] };
  group: { name: string } | null;
  _count: { progress: number };
  submissions: {
    status: string;
    score: number | null;
    gradedAt: Date | null;
    assessment: { kind: string };
  }[];
};

function toStudentRow(e: EnrollmentRowRecord): StudentRow {
  const lessons = e.course.modules.reduce((n, m) => n + m._count.lessons, 0);
  const graded = e.submissions
    .filter((s) => s.score != null)
    .sort((a, b) => (b.gradedAt?.getTime() ?? 0) - (a.gradedAt?.getTime() ?? 0));
  const exam = e.submissions
    .filter((s) => s.assessment.kind === "EXAM" && s.score != null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
  return {
    enrollmentId: e.id,
    kind: "enrollment",
    name: e.user.name,
    dni: maskedDni(e.user.documentType, e.user.documentNumber),
    email: e.user.email,
    examScore: exam?.score ?? null,
    courseTitle: e.course.title,
    groupName: e.group?.name ?? null,
    state: stateOf(e),
    progress: lessons > 0 ? Math.min(100, Math.round((e._count.progress / lessons) * 100)) : 0,
    grade: graded[0]?.score ?? null,
    lastAccessAt: e.lastAccessAt,
  };
}

export const ALL_GROUPS = "todos";

/**
 * P5 / P5d · Alumnos del curso. `groupId` = «todos» (solo quien ve todos los grupos) o un grupo; sin
 * grupos, los matriculados sin grupo. Quien puede invitar (organización o dueño del contenido) ve
 * también los pagos por confirmar y las invitaciones pendientes; el docente de grupo, solo a quienes
 * ya tienen el pago confirmado (Figma: nota de P5d/P16d).
 */
export async function getGroupStudents(
  access: OrgAccess,
  course: VisibleCourse,
  groupId: string | null,
) {
  const groups = await visibleGroups(access, course);
  const ownsCourse = isOrgAdmin(access) || course.instructorId === access.user.id;
  const all = ownsCourse && groupId === ALL_GROUPS && groups.length > 0;
  const selected = all ? null : (groups.find((g) => g.id === groupId) ?? groups[0] ?? null);
  const groupWhere = all
    ? {}
    : selected
      ? { groupId: selected.id }
      : ownsCourse
        ? { groupId: null }
        : { id: "__ninguno__" };

  const [enrollments, invitations] = await Promise.all([
    db.enrollment.findMany({
      where: {
        courseId: course.id,
        status: {
          in: ownsCourse ? ["ACTIVE", "COMPLETED", "PENDING", "OBSERVED"] : ["ACTIVE", "COMPLETED"],
        },
        ...groupWhere,
      },
      orderBy: { user: { name: "asc" } },
      select: enrollmentRowSelect,
    }),
    ownsCourse
      ? db.invitation.findMany({
          where: {
            courseId: course.id,
            role: "STUDENT",
            acceptedAt: null,
            ...(all ? {} : { groupId: selected?.id ?? null }),
          },
          orderBy: { name: "asc" },
          select: { id: true, name: true, email: true, documentNumber: true, expiresAt: true },
        })
      : Promise.resolve([]),
  ]);

  const enrolledEmails = new Set(enrollments.map((e) => e.user.email.toLowerCase()));
  const invited: StudentRow[] = invitations
    .filter((i) => !enrolledEmails.has(i.email.toLowerCase()))
    .map((i) => ({
      enrollmentId: i.id,
      kind: "invitation",
      name: i.name,
      dni: maskedDni("DNI", i.documentNumber),
      email: i.email,
      examScore: null,
      courseTitle: course.title,
      groupName: null,
      state: "invitation",
      progress: 0,
      grade: null,
      lastAccessAt: null,
    }));

  return {
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      scheduleLabel: g.scheduleLabel,
      label: g.scheduleLabel ? `${g.name} · ${g.scheduleLabel}` : g.name,
    })),
    selected: selected
      ? {
          id: selected.id,
          name: selected.name,
          label: selected.scheduleLabel
            ? `${selected.name} · ${selected.scheduleLabel}`
            : selected.name,
        }
      : null,
    all,
    canInvite: ownsCourse,
    students: [...enrollments.map(toStudentRow), ...invited].sort((a, b) =>
      a.name.localeCompare(b.name, "es"),
    ),
  };
}

// -----------------------------------------------------------------------------
// P16d · Alumnos (todos los de sus grupos)
// -----------------------------------------------------------------------------

export async function listMyStudents(access: OrgAccess, now = new Date()) {
  const staleBefore = new Date(now.getTime() - NO_PROGRESS_DAYS * DAY);
  const enrollments = await db.enrollment.findMany({
    where: { AND: [staffEnrollmentScope(access), { status: { in: ["ACTIVE", "COMPLETED"] } }] },
    orderBy: [{ lastAccessAt: { sort: "desc", nulls: "last" } }],
    select: { ...enrollmentRowSelect, courseId: true, groupId: true },
  });
  const rows = enrollments.map(toStudentRow);
  const noProgress = enrollments
    .filter((e) => e.status === "ACTIVE" && (!e.lastAccessAt || e.lastAccessAt < staleBefore))
    .map((e) => e.id);
  const courseIds = new Set(enrollments.map((e) => e.courseId));
  const groupIds = new Set(enrollments.map((e) => e.groupId).filter(Boolean));
  return {
    rows,
    noProgress: new Set(noProgress),
    courseCount: courseIds.size,
    groupCount: groupIds.size,
  };
}

// -----------------------------------------------------------------------------
// P7 · Calificar
// -----------------------------------------------------------------------------

export interface GradingDetail {
  id: string;
  studentName: string;
  studentFirstName: string;
  assessmentTitle: string;
  courseTitle: string;
  passingScore: number;
  content: string;
  links: string[];
  text: string;
  submittedAt: Date;
  status: "PENDING" | "APPROVED" | "REJECTED";
  score: number | null;
  feedback: string | null;
}

const URL_RE = /https?:\/\/[^\s<>"')]+/g;

export async function getGradingQueue(access: OrgAccess, submissionId: string | null) {
  const queue = (await pendingSubmissions(access)).map(toPendingRow);
  const targetId = submissionId ?? queue[0]?.id ?? null;
  let detail: GradingDetail | null = null;

  if (targetId) {
    const s = await db.submission.findFirst({
      where: { id: targetId, enrollment: staffEnrollmentScope(access) },
      include: {
        assessment: {
          select: { title: true, passingScore: true, course: { select: { title: true } } },
        },
        enrollment: { select: { user: { select: { name: true } } } },
      },
    });
    if (s) {
      const links = s.contentUrlOrText.match(URL_RE) ?? [];
      detail = {
        id: s.id,
        studentName: s.enrollment.user.name,
        studentFirstName: s.enrollment.user.name.split(/\s+/)[0] ?? s.enrollment.user.name,
        assessmentTitle: s.assessment.title,
        courseTitle: s.assessment.course.title,
        passingScore: s.assessment.passingScore,
        content: s.contentUrlOrText,
        links,
        text: s.contentUrlOrText.replace(URL_RE, "").replace(/\s+/g, " ").trim(),
        submittedAt: s.submittedAt,
        status: s.status,
        score: s.score,
        feedback: s.feedback,
      };
    }
  }

  const position = detail ? queue.findIndex((q) => q.id === detail!.id) : -1;
  return { queue, detail, position };
}

// -----------------------------------------------------------------------------
// P17d · Ayuda (consultas de contenido de sus cursos)
// -----------------------------------------------------------------------------

export async function listHelpQuestions(access: OrgAccess) {
  const tickets = await db.ticket.findMany({
    where: {
      organizationId: access.organizationId,
      category: "CONTENT",
      course: staffCourseScope(access),
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: {
      user: {
        select: {
          name: true,
          enrollments: { select: { courseId: true, group: { select: { name: true } } } },
        },
      },
      course: { select: { id: true, title: true } },
    },
  });

  return tickets.map((t) => ({
    id: t.id,
    studentName: t.user.name,
    courseTitle: t.course?.title ?? "",
    subject: t.subject,
    message: t.message,
    groupName:
      t.user.enrollments.find((e) => e.courseId === t.course?.id)?.group?.name ?? "Sin grupo",
    createdAt: t.createdAt,
    answer: t.answer,
    status: t.answer
      ? ("answered" as const)
      : t.status === "CLOSED"
        ? ("closed" as const)
        : ("open" as const),
  }));
}

// -----------------------------------------------------------------------------
// P18s / P18 · Ver como alumno
// -----------------------------------------------------------------------------

export interface PreviewGroupOption {
  id: string;
  courseSlug: string;
  courseTitle: string;
  groupName: string;
  detail: string;
  startsAt: string;
  endsAt: string | null;
  blockLabel: BlockLabel;
  blockCount: number;
}

/**
 * Grupos que puede previsualizar quien entra. Los piden el marco del panel, la ficha del curso y
 * algunas páginas en el mismo render: memoizado por petición (por valores, no por objeto).
 */
const previewGroupRows = cache(
  async (organizationId: string, userId: string, role: OrgAccess["role"]) => {
    const access: OrgAccess = { user: { id: userId, email: "" }, organizationId, role };
    return db.courseGroup.findMany({
      where: {
        cancelledAt: null,
        course: staffCourseScope(access),
        ...(isOrgAdmin(access)
          ? {}
          : {
              OR: [
                { instructorId: userId },
                { instructorId: null, course: { instructorId: userId } },
                { course: { instructorId: userId } },
              ],
            }),
      },
      orderBy: [{ course: { title: "asc" } }, { startsAt: "asc" }],
      select: {
        id: true,
        name: true,
        scheduleLabel: true,
        startsAt: true,
        endsAt: true,
        course: {
          select: {
            slug: true,
            title: true,
            blockLabel: true,
            _count: { select: { modules: true } },
          },
        },
      },
    });
  },
);

export async function listPreviewGroups(access: OrgAccess, now = new Date()) {
  const groups = await previewGroupRows(access.organizationId, access.user.id, access.role);

  const fmt = new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    day: "numeric",
    month: "short",
  });

  return groups.map((g): PreviewGroupOption => {
    const windows = blockWindows({
      label: g.course.blockLabel,
      count: g.course._count.modules,
      startsAt: g.startsAt,
      endsAt: g.endsAt,
    });
    const i = currentBlockIndex(windows, now);
    const noun =
      g.course.blockLabel === "WEEK"
        ? "semana"
        : g.course.blockLabel === "UNIT"
          ? "unidad"
          : "módulo";
    const where =
      windows.length === 0
        ? "sin bloques"
        : i === -1
          ? `empieza el ${fmt.format(g.startsAt).replace(".", "")}`
          : i >= windows.length
            ? "terminó"
            : `${noun} ${i + 1} de ${windows.length}`;
    return {
      id: g.id,
      courseSlug: g.course.slug,
      courseTitle: g.course.title,
      groupName: g.name,
      detail: [g.name, g.scheduleLabel, where].filter(Boolean).join(" · "),
      startsAt: g.startsAt.toISOString(),
      endsAt: g.endsAt?.toISOString() ?? null,
      blockLabel: g.course.blockLabel,
      blockCount: g.course._count.modules,
    };
  });
}

// -----------------------------------------------------------------------------
// P3r · Editar recurso (descripción, material adjunto y preguntas de repaso)
// -----------------------------------------------------------------------------

export interface EditorAttachment {
  id: string;
  title: string;
  url: string;
}

export interface EditorQuestion {
  id: string;
  kind: "SINGLE" | "TRUE_FALSE";
  prompt: string;
  options: string[];
  correct: number;
  explanation: string | null;
}

export interface ResourceEditorData {
  lessonId: string;
  courseTitle: string;
  blockTitle: string;
  /** Posición del recurso en su bloque (1…total). */
  position: number;
  total: number;
  kind: ResourceKind;
  title: string;
  url: string | null;
  body: RichDoc | null;
  attachments: EditorAttachment[];
  questions: EditorQuestion[];
  canEdit: boolean;
}

/** Recurso del curso para su página de edición; null si no es de este curso. */
export async function getResourceEditor(
  course: VisibleCourse,
  lessonId: string,
): Promise<ResourceEditorData | null> {
  const lesson = await db.lesson.findFirst({
    where: { id: lessonId, module: { courseId: course.id } },
    include: {
      module: {
        select: {
          title: true,
          lessons: { orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: { id: true } },
        },
      },
      attachments: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
      questions: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
    },
  });
  if (!lesson) return null;
  const siblings = lesson.module.lessons;
  return {
    lessonId: lesson.id,
    courseTitle: course.title,
    blockTitle: lesson.module.title,
    position: siblings.findIndex((s) => s.id === lesson.id) + 1,
    total: siblings.length,
    kind: lesson.kind as ResourceKind,
    title: lesson.title,
    url: lesson.url,
    body: cleanRichDoc(lesson.body) ?? richDocFromText(lesson.description),
    attachments: lesson.attachments.map((a) => ({ id: a.id, title: a.title, url: a.url })),
    questions: lesson.questions.map((q) => ({
      id: q.id,
      kind: q.kind,
      prompt: q.prompt,
      options: q.options,
      correct: q.correct,
      explanation: q.explanation,
    })),
    canEdit: course.canEdit,
  };
}
