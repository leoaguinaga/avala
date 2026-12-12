import "server-only";

import { prisma } from "@/server/db";
import { recordAudit, recordAuditSafe } from "@/server/audit";
import {
  SessionContext,
  ORG_ADMIN_ROLES,
  requireAuth,
  assertOrgAdmin,
  AuthorizationError,
} from "@/server/policies";
import { requireActiveOrgRole, requireOrgRole } from "@/server/org-access";
import crypto from "crypto";
import { generateAvalaCode } from "@/lib/certificate-code";
import type { AssessmentKind, SubmissionStatus } from "@prisma/client";
import { finalScore } from "@/lib/aula-rules";

export interface IssueCertificateResult {
  success: boolean;
  code: string;
  sha256: string;
  isAlreadyIssued?: boolean;
}

/**
 * Genera el hash criptográfico SHA-256 de auditoría del certificado.
 */
function generateCertificateSha256(data: {
  code: string;
  studentId: string;
  courseId: string;
  issuedAt: Date;
}): string {
  const payload = `${data.code}|${data.studentId}|${data.courseId}|${data.issuedAt.toISOString()}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}

/**
 * Emite un certificado oficial para un alumno con matrícula COMPLETED (AC-16).
 * Solo la organización (OWNER/ADMIN) emite; el docente no (plan 004 §1).
 * Es IDEMPOTENTE: si ya se emitió, devuelve el existente sin duplicar ni fallar.
 */
export async function issueCertificate(
  session: SessionContext | null | undefined,
  enrollmentId: string,
): Promise<IssueCertificateResult> {
  requireAuth(session);

  const enrollment = await prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      course: {
        include: {
          organization: true,
          assessments: { select: { id: true, kind: true, passingScore: true } },
        },
      },
      user: true,
      certificate: true,
      submissions: { select: { assessmentId: true, score: true, status: true } },
    },
  });

  if (!enrollment) {
    throw new AuthorizationError("Matrícula no encontrada", 404);
  }

  const access = await requireOrgRole(session, enrollment.course.organizationId, ORG_ADMIN_ROLES);
  const user = assertOrgAdmin(access, enrollment.course.organizationId);

  // AC-16: Debe tener la matrícula completada
  if (enrollment.status !== "COMPLETED") {
    throw new AuthorizationError(
      "No se puede emitir el certificado: el alumno no ha completado el 100% de los requisitos del programa",
      400,
    );
  }

  return createCertificate(enrollment, user.id, false);
}

type IssuableEnrollment = {
  id: string;
  userId: string;
  courseId: string;
  status: string;
  user: { name: string };
  certificate: { code: string; sha256: string } | null;
  submissions: { assessmentId: string; score: number | null; status: SubmissionStatus }[];
  course: {
    title: string;
    hours: number | null;
    organizationId: string;
    certValidityMonths: number | null;
    organization: { city: string | null } | null;
    assessments: { id: string; kind: AssessmentKind; passingScore: number }[];
  };
};

/** Fecha de vencimiento según la vigencia del curso (P3c). `null` = no vence. */
export function certificateExpiry(issuedAt: Date, validityMonths: number | null): Date | null {
  if (validityMonths == null || validityMonths <= 0) return null;
  const d = new Date(issuedAt);
  d.setMonth(d.getMonth() + validityMonths);
  return d;
}

/** Crea el certificado (código único, hash y auditoría). Idempotente. */
async function createCertificate(
  enrollment: IssuableEnrollment,
  actorId: string,
  automatic: boolean,
): Promise<IssueCertificateResult> {
  if (enrollment.certificate) {
    return {
      success: true,
      code: enrollment.certificate.code,
      sha256: enrollment.certificate.sha256,
      isAlreadyIssued: true,
    };
  }

  // Generar código único Crockford base32 (AVL-XXXX-XXXX) y SHA-256
  let code = generateAvalaCode();
  let exists = await prisma.certificate.findUnique({ where: { code } });
  while (exists) {
    code = generateAvalaCode();
    exists = await prisma.certificate.findUnique({ where: { code } });
  }

  const issuedAt = new Date();
  const expiresAt = certificateExpiry(issuedAt, enrollment.course.certValidityMonths);

  const sha256 = generateCertificateSha256({
    code,
    studentId: enrollment.userId,
    courseId: enrollment.courseId,
    issuedAt,
  });

  const approvedScore = finalScore(enrollment.course.assessments, enrollment.submissions);

  const certificate = await prisma.certificate.create({
    data: {
      code,
      sha256,
      status: "VALID",
      issuedAt,
      expiresAt,
      hours: enrollment.course.hours ?? 0,
      grade: approvedScore,
      place: enrollment.course.organization?.city ?? null,
      enrollmentId: enrollment.id,
    },
  });

  // Registro de Auditoría
  await recordAudit({
    actorId,
    action: automatic ? "AUTO_ISSUE_CERTIFICATE" : "ISSUE_CERTIFICATE",
    target: { type: "Certificate", id: certificate.code },
    organizationId: enrollment.course.organizationId,
    metadata: {
      enrollmentId: enrollment.id,
      courseTitle: enrollment.course.title,
      studentName: enrollment.user.name,
      sha256,
      issuedAt: issuedAt.toISOString(),
      automatic,
    },
  });

  return {
    success: true,
    code: certificate.code,
    sha256: certificate.sha256,
    isAlreadyIssued: false,
  };
}

/**
 * Emisión automática (P3c «Emisión: automática al aprobar»): la llama el cierre del curso cuando la
 * matrícula pasa a COMPLETED. Sin sesión: el actor del registro es el propio alumno. Devuelve el
 * código, o `null` si el curso no emite solo o ya tenía certificado.
 */
export async function autoIssueCertificate(enrollmentId: string): Promise<string | null> {
  const enrollment = await prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      course: {
        include: {
          organization: true,
          assessments: { select: { id: true, kind: true, passingScore: true } },
        },
      },
      user: true,
      certificate: true,
      submissions: { select: { assessmentId: true, score: true, status: true } },
    },
  });
  if (!enrollment || enrollment.status !== "COMPLETED" || !enrollment.course.certAutoIssue) {
    return null;
  }
  if (enrollment.certificate) return null;
  const res = await createCertificate(enrollment, enrollment.userId, true);
  return res.code;
}

/**
 * Revoca un certificado emitido con motivo obligatorio (AC-17). Solo la organización.
 */
export async function revokeCertificate(
  session: SessionContext | null | undefined,
  input: {
    code: string;
    reason: string;
  },
) {
  requireAuth(session);

  if (!input.reason || input.reason.trim().length < 8) {
    throw new AuthorizationError(
      "Debes indicar un motivo de revocación oficial de al menos 8 caracteres",
      400,
    );
  }

  const certificate = await prisma.certificate.findUnique({
    where: { code: input.code.trim().toUpperCase() },
    include: {
      enrollment: {
        include: {
          course: true,
          user: true,
        },
      },
    },
  });

  if (!certificate) {
    throw new AuthorizationError("Certificado no encontrado", 404);
  }

  const access = await requireOrgRole(
    session,
    certificate.enrollment.course.organizationId,
    ORG_ADMIN_ROLES,
  );
  const user = assertOrgAdmin(access, certificate.enrollment.course.organizationId);

  const revokedAt = new Date();
  const updated = await prisma.certificate.update({
    where: { id: certificate.id },
    data: {
      status: "REVOKED",
      revokedAt,
      revocationReason: input.reason.trim(),
      pdfKey: null,
    },
  });

  // Registro de Auditoría
  await recordAudit({
    actorId: user.id,
    action: "REVOKE_CERTIFICATE",
    target: { type: "Certificate", id: certificate.code },
    organizationId: certificate.enrollment.course.organizationId,
    metadata: {
      reason: input.reason.trim(),
      revokedAt: revokedAt.toISOString(),
      studentName: certificate.enrollment.user.name,
    },
  });

  return updated;
}

/**
 * Reenvía el certificado al alumno (P8, «Reenviar»). Solo la organización y solo si sigue válido.
 * `send` envía el correo y dice si salió; queda en el historial.
 */
export async function resendCertificate(
  session: SessionContext | null | undefined,
  code: string,
  send: (code: string) => Promise<boolean>,
) {
  requireAuth(session);
  const certificate = await prisma.certificate.findUnique({
    where: { code },
    include: { enrollment: { include: { course: true } } },
  });
  if (!certificate) throw new AuthorizationError("Certificado no encontrado", 404);

  const orgId = certificate.enrollment.course.organizationId;
  const access = await requireOrgRole(session, orgId, ORG_ADMIN_ROLES);
  const user = assertOrgAdmin(access, orgId);
  if (certificate.status === "REVOKED" || certificate.revokedAt) {
    throw new AuthorizationError("Un certificado revocado no se reenvía", 400);
  }

  if (!(await send(certificate.code))) {
    throw new AuthorizationError("No se pudo enviar el correo. Vuelve a intentarlo.", 502);
  }
  await recordAuditSafe({
    actorId: user.id,
    action: "RESEND_CERTIFICATE",
    target: { type: "Certificate", id: certificate.code },
    organizationId: orgId,
  });
}

/**
 * Colección de certificados de un estudiante autenticado.
 */
export async function getStudentCertificatesCollection(session: SessionContext | null | undefined) {
  const user = requireAuth(session);

  return await prisma.certificate.findMany({
    where: {
      enrollment: {
        userId: user.id,
      },
    },
    include: {
      enrollment: {
        include: {
          course: {
            include: {
              instructor: {
                select: { name: true, institution: true },
              },
            },
          },
        },
      },
    },
    orderBy: { issuedAt: "desc" },
  });
}

/**
 * Panel de emisión de la organización activa: alumnos completados y certificados emitidos.
 * Solo OWNER/ADMIN.
 */
export async function getOrgCertificatesDashboard(session: SessionContext | null | undefined) {
  const access = await requireActiveOrgRole(session, ORG_ADMIN_ROLES);

  const enrollments = await prisma.enrollment.findMany({
    where: {
      course: { organizationId: access.organizationId },
      status: "COMPLETED",
    },
    include: {
      course: true,
      user: true,
      certificate: true,
    },
    orderBy: { completedAt: "desc" },
  });

  return enrollments;
}
