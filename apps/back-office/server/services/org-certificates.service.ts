import "server-only";

import type { SubmissionStatus } from "@prisma/client";
import { db } from "@/server/db";
import { assertOrgAdmin, type OrgAccess } from "@/server/policies";
import { certificateProgress, isApproved, type CertificateProgress } from "@/lib/aula-rules";
import { deriveCertificateState } from "@/lib/certificate-code";
import { maskedDni } from "@/lib/panel-format";
import { printedVerifyUrl } from "@/server/certificate-qr";

/**
 * Certificados de la organización (plan 004 §4, Figma 07 · P8, P8b, P8d, P8e, P8i). Solo OWNER/ADMIN.
 * Por emitir: matrículas que cumplieron la regla del curso (COMPLETED) sin certificado.
 * Aún no cumplen: matrículas activas a las que les falta algo, las más avanzadas primero.
 */

export type CertificatesTab = "por-emitir" | "emitidos" | "revocados";

/** Filas de «Listos para emitir», «Aún no cumplen» y «Emitidos recientes». */
export const READY_TAKE = 50;
export const NOT_YET_TAKE = 8;
export const RECENT_TAKE = 5;
/** Filas de las pestañas Emitidos y Revocados. */
export const ISSUED_TAKE = 50;

const orgCourse = (access: OrgAccess) => ({ course: { organizationId: access.organizationId } });

export function readyToIssueWhere(access: OrgAccess) {
  return { ...orgCourse(access), status: "COMPLETED" as const, certificate: { is: null } };
}

function issuedWhere(access: OrgAccess, revoked?: boolean) {
  return {
    enrollment: orgCourse(access),
    ...(revoked === undefined ? {} : revoked ? { status: "REVOKED" as const } : {}),
  };
}

// -----------------------------------------------------------------------------
// Regla y nota
// -----------------------------------------------------------------------------

/** Lo que hace falta cargar de una matrícula para evaluar la regla del curso. */
const progressInclude = {
  user: { select: { name: true, documentType: true, documentNumber: true } },
  progress: { select: { lessonId: true } },
  submissions: { select: { assessmentId: true, score: true, status: true, submittedAt: true } },
  course: {
    select: {
      id: true,
      title: true,
      certRequireLessons: true,
      certRequireQuizzes: true,
      certRequireTasks: true,
      certRequireExam: true,
      modules: { select: { lessons: { select: { id: true, kind: true } } } },
      assessments: {
        select: { id: true, title: true, kind: true, required: true, passingScore: true },
      },
    },
  },
} as const;

type GradedSubmission = {
  assessmentId: string;
  score: number | null;
  status: SubmissionStatus;
};

type GradeInput = {
  submissions: GradedSubmission[];
  course: { assessments: { id: string; kind: string; passingScore: number }[] };
};

type ProgressEnrollment = {
  progress: { lessonId: string }[];
  submissions: GradedSubmission[];
  course: {
    certRequireLessons: boolean;
    certRequireQuizzes: boolean;
    certRequireTasks: boolean;
    certRequireExam: boolean;
    modules: { lessons: { id: string; kind: string }[] }[];
    assessments: {
      id: string;
      title: string;
      kind: "EXAM" | "QUIZ" | "TASK";
      required: boolean;
      passingScore: number;
    }[];
  };
};

function progressOf(e: ProgressEnrollment): CertificateProgress {
  const resources = e.course.modules.flatMap((m) => m.lessons).filter((l) => l.kind !== "LIVE");
  const reviewed = new Set(e.progress.map((p) => p.lessonId));
  return certificateProgress({
    rule: {
      lessons: e.course.certRequireLessons,
      quizzes: e.course.certRequireQuizzes,
      tasks: e.course.certRequireTasks,
      exam: e.course.certRequireExam,
    },
    lessons: {
      total: resources.length,
      reviewed: resources.filter((l) => reviewed.has(l.id)).length,
    },
    assessments: e.course.assessments.map((a) => ({
      id: a.id,
      title: a.title,
      kind: a.kind,
      required: a.required,
      approved: e.submissions.some((s) => s.assessmentId === a.id && isApproved(s, a.passingScore)),
    })),
  });
}

/**
 * Nota final (0–20): la del examen aprobado si hay; si no, el promedio de las evaluaciones
 * aprobadas con nota. `null` si no hay ninguna.
 */
export function finalGrade(e: GradeInput): number | null {
  const best = new Map<string, number>();
  for (const s of e.submissions) {
    const a = e.course.assessments.find((x) => x.id === s.assessmentId);
    if (!a || s.score == null || !isApproved(s, a.passingScore)) continue;
    best.set(a.id, Math.max(best.get(a.id) ?? 0, s.score));
  }
  const exam = e.course.assessments.find((a) => a.kind === "EXAM" && best.has(a.id));
  if (exam) return best.get(exam.id)!;
  if (best.size === 0) return null;
  const scores = [...best.values()];
  return Math.round(scores.reduce((t, n) => t + n, 0) / scores.length);
}

// -----------------------------------------------------------------------------
// Filas
// -----------------------------------------------------------------------------

export interface ReadyRow {
  enrollmentId: string;
  studentName: string;
  studentDni: string;
  courseTitle: string;
  grade: number | null;
  /** «4 de 4 cumplidas». */
  conditions: string;
}

export interface NotYetRow {
  enrollmentId: string;
  studentName: string;
  studentDni: string;
  courseTitle: string;
  /** Lo que falta: «Aprobar el examen final» o «Nota mínima 14». */
  pending: string;
  /** «3 de 4» (warning) o «No aprobó» (danger). */
  state: { label: string; tone: "warning" | "danger" };
}

export type CertificateState = "VALID" | "EXPIRED" | "REVOKED";

export interface IssuedRow {
  id: string;
  code: string;
  studentName: string;
  studentDni: string;
  courseTitle: string;
  issuedAt: Date;
  state: CertificateState;
  revocationReason: string | null;
}

const issuedSelect = {
  id: true,
  code: true,
  status: true,
  issuedAt: true,
  expiresAt: true,
  revokedAt: true,
  revocationReason: true,
  enrollment: {
    select: {
      user: { select: { name: true, documentType: true, documentNumber: true } },
      course: { select: { title: true } },
    },
  },
} as const;

type IssuedLoaded = {
  id: string;
  code: string;
  status: string;
  issuedAt: Date;
  expiresAt: Date | null;
  revokedAt: Date | null;
  revocationReason: string | null;
  enrollment: {
    user: { name: string; documentType: string | null; documentNumber: string | null };
    course: { title: string };
  };
};

function toIssuedRow(c: IssuedLoaded, now: Date): IssuedRow {
  return {
    id: c.id,
    code: c.code,
    studentName: c.enrollment.user.name,
    studentDni: maskedDni(c.enrollment.user.documentType, c.enrollment.user.documentNumber),
    courseTitle: c.enrollment.course.title,
    issuedAt: c.issuedAt,
    state: deriveCertificateState(c, now),
    revocationReason: c.revocationReason,
  };
}

// -----------------------------------------------------------------------------
// Lecturas
// -----------------------------------------------------------------------------

export async function getCertificatesCounts(access: OrgAccess) {
  assertOrgAdmin(access, access.organizationId);
  const [porEmitir, emitidos, revocados] = await Promise.all([
    db.enrollment.count({ where: readyToIssueWhere(access) }),
    db.certificate.count({ where: issuedWhere(access) }),
    db.certificate.count({ where: issuedWhere(access, true) }),
  ]);
  return { "por-emitir": porEmitir, emitidos, revocados } satisfies Record<CertificatesTab, number>;
}

export interface PorEmitirData {
  ready: ReadyRow[];
  notYet: NotYetRow[];
  recent: IssuedRow[];
}

export async function getPorEmitir(access: OrgAccess, now = new Date()): Promise<PorEmitirData> {
  assertOrgAdmin(access, access.organizationId);
  const [ready, active, recent] = await Promise.all([
    db.enrollment.findMany({
      where: readyToIssueWhere(access),
      include: progressInclude,
      orderBy: { completedAt: "asc" },
      take: READY_TAKE,
    }),
    db.enrollment.findMany({
      where: { ...orgCourse(access), status: "ACTIVE" },
      include: progressInclude,
      orderBy: { lastAccessAt: { sort: "desc", nulls: "last" } },
      take: 100,
    }),
    db.certificate.findMany({
      where: issuedWhere(access),
      select: issuedSelect,
      orderBy: { issuedAt: "desc" },
      take: RECENT_TAKE,
    }),
  ]);

  return {
    ready: ready.map((e) => {
      const p = progressOf(e);
      const n = p.items.length;
      return {
        enrollmentId: e.id,
        studentName: e.user.name,
        studentDni: maskedDni(e.user.documentType, e.user.documentNumber),
        courseTitle: e.course.title,
        grade: finalGrade(e),
        conditions: n === 0 ? "Sin condiciones" : `${n} de ${n} cumplidas`,
      };
    }),
    notYet: active
      .map((e) => ({ e, p: progressOf(e) }))
      .filter(({ p }) => p.items.length > 0 && !p.met && p.items.some((i) => i.done))
      .sort(
        (a, b) =>
          b.p.items.filter((i) => i.done).length / b.p.items.length -
          a.p.items.filter((i) => i.done).length / a.p.items.length,
      )
      .slice(0, NOT_YET_TAKE)
      .map(({ e, p }) => {
        // Si desaprobó una evaluación obligatoria, eso es lo que se muestra.
        const failed = e.course.assessments.find(
          (a) =>
            (a.kind !== "TASK" || a.required) &&
            e.submissions.some(
              (s) => s.assessmentId === a.id && (s.status === "REJECTED" || s.score != null),
            ) &&
            !e.submissions.some((s) => s.assessmentId === a.id && isApproved(s, a.passingScore)),
        );
        const done = p.items.filter((i) => i.done).length;
        return {
          enrollmentId: e.id,
          studentName: e.user.name,
          studentDni: maskedDni(e.user.documentType, e.user.documentNumber),
          courseTitle: e.course.title,
          pending: failed
            ? `Nota mínima ${failed.passingScore}`
            : (p.items.find((i) => !i.done)?.label ?? "—"),
          state: failed
            ? { label: "No aprobó", tone: "danger" as const }
            : { label: `${done} de ${p.items.length}`, tone: "warning" as const },
        };
      }),
    recent: recent.map((c) => toIssuedRow(c, now)),
  };
}

export async function listIssuedCertificates(
  access: OrgAccess,
  revoked: boolean,
  now = new Date(),
): Promise<IssuedRow[]> {
  assertOrgAdmin(access, access.organizationId);
  const rows = await db.certificate.findMany({
    where: issuedWhere(access, revoked ? true : undefined),
    select: issuedSelect,
    orderBy: revoked ? { revokedAt: "desc" } : { issuedAt: "desc" },
    take: ISSUED_TAKE,
  });
  return rows.map((c) => toIssuedRow(c, now));
}

// -----------------------------------------------------------------------------
// Detalle (P8d)
// -----------------------------------------------------------------------------

export interface CertificateDetail {
  id: string;
  code: string;
  studentName: string;
  courseTitle: string;
  org: { name: string; accentColor: string };
  verifyUrl: string;
  state: CertificateState;
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
  grade: number | null;
  signers: string[];
  history: { at: string; text: string }[];
}

const ACTION_TEXT: Record<string, string> = {
  ISSUE_CERTIFICATE: "Emitido por",
  RESEND_CERTIFICATE: "Reenviado al alumno por",
  REVOKE_CERTIFICATE: "Revocado por",
};

export async function getCertificateDetail(
  access: OrgAccess,
  code: string,
  now = new Date(),
): Promise<CertificateDetail | null> {
  assertOrgAdmin(access, access.organizationId);
  const c = await db.certificate.findFirst({
    where: { code, enrollment: orgCourse(access) },
    include: {
      enrollment: {
        select: {
          user: { select: { name: true } },
          course: {
            select: {
              title: true,
              organization: {
                select: {
                  name: true,
                  accentColor: true,
                  signers: { orderBy: { order: "asc" }, take: 2, select: { name: true } },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!c) return null;

  const [logs, verifications] = await Promise.all([
    db.auditLog.findMany({
      where: {
        targetType: "Certificate",
        targetId: c.code,
        action: { in: Object.keys(ACTION_TEXT) },
      },
      select: { action: true, createdAt: true, actor: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.certificateVerification.aggregate({
      where: { certificateId: c.id },
      _count: true,
      _max: { verifiedAt: true },
    }),
  ]);

  const history = logs.map((l) => ({
    at: l.createdAt.toISOString(),
    text: `${ACTION_TEXT[l.action]} ${l.actor.name}`,
  }));
  // Si se emitió antes de llevar historial, la emisión sale de la fecha del certificado.
  if (!logs.some((l) => l.action === "ISSUE_CERTIFICATE")) {
    history.unshift({ at: c.issuedAt.toISOString(), text: "Emitido" });
  }
  if (verifications._count > 0 && verifications._max.verifiedAt) {
    const n = verifications._count;
    history.push({
      at: verifications._max.verifiedAt.toISOString(),
      text: `Verificado ${n === 1 ? "1 vez" : `${n} veces`} en la página pública`,
    });
  }
  history.sort((a, b) => a.at.localeCompare(b.at));

  const org = c.enrollment.course.organization;
  return {
    id: c.id,
    code: c.code,
    studentName: c.enrollment.user.name,
    courseTitle: c.enrollment.course.title,
    org: { name: org.name, accentColor: org.accentColor },
    verifyUrl: printedVerifyUrl(c.code),
    state: deriveCertificateState(c, now),
    issuedAt: c.issuedAt.toISOString(),
    expiresAt: c.expiresAt?.toISOString() ?? null,
    revokedAt: c.revokedAt?.toISOString() ?? null,
    revocationReason: c.revocationReason,
    grade: c.grade == null ? null : Number(c.grade),
    signers: org.signers.map((s) => s.name),
    history,
  };
}

// -----------------------------------------------------------------------------
// Exportar (P8)
// -----------------------------------------------------------------------------

const csvCell = (v: string | number | null | undefined) => {
  const s = v == null ? "" : String(v);
  // Comillas y fórmulas de hoja de cálculo neutralizadas.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const ISO_DAY = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");

/** CSV de una pestaña. Lleva el documento completo: es para la propia organización. */
export async function exportCertificatesCsv(
  access: OrgAccess,
  tab: CertificatesTab,
): Promise<string> {
  assertOrgAdmin(access, access.organizationId);
  const now = new Date();
  let lines: (string | number | null)[][];

  if (tab === "por-emitir") {
    const rows = await db.enrollment.findMany({
      where: readyToIssueWhere(access),
      include: progressInclude,
      orderBy: { completedAt: "asc" },
    });
    lines = [
      ["Alumno", "Documento", "Curso", "Nota final"],
      ...rows.map((e) => [e.user.name, e.user.documentNumber, e.course.title, finalGrade(e)]),
    ];
  } else {
    const rows = await db.certificate.findMany({
      where: issuedWhere(access, tab === "revocados" ? true : undefined),
      include: {
        enrollment: {
          select: {
            user: { select: { name: true, documentNumber: true } },
            course: { select: { title: true } },
          },
        },
      },
      orderBy: { issuedAt: "desc" },
    });
    const STATE: Record<CertificateState, string> = {
      VALID: "Válido",
      EXPIRED: "Vencido",
      REVOKED: "Revocado",
    };
    lines = [
      ["Código", "Alumno", "Documento", "Curso", "Nota", "Emitido", "Vence", "Estado", "Motivo"],
      ...rows.map((c) => [
        c.code,
        c.enrollment.user.name,
        c.enrollment.user.documentNumber,
        c.enrollment.course.title,
        c.grade == null ? null : Number(c.grade),
        ISO_DAY(c.issuedAt),
        ISO_DAY(c.expiresAt),
        STATE[deriveCertificateState(c, now)],
        c.revocationReason,
      ]),
    ];
  }
  return lines.map((l) => l.map(csvCell).join(",")).join("\r\n");
}
