import "server-only";

import { db } from "@/server/db";
import { assertOrgAdmin, staffEnrollmentScope, type OrgAccess } from "@/server/policies";
import {
  pendingSubmissions,
  toPendingRow,
  type PendingSubmissionRow,
} from "@/server/services/teacher-panel.service";
import { getPaymentsToConfirm, type ToConfirmSummary } from "@/server/services/payments.service";

/**
 * Pendientes de la organización (plan 004 §4, Figma 07 · P1). Solo OWNER/ADMIN: pagos por
 * confirmar, entregas por calificar y certificados por emitir.
 */

export interface OrgPendientesData {
  payments: ToConfirmSummary;
  toGrade: PendingSubmissionRow[];
  toGradeCount: number;
  oldestSubmittedAt: Date | null;
  certificatesCount: number;
}

const TO_GRADE_TAKE = 8;

/** Matrículas que cumplieron la regla del curso y aún no tienen certificado. */
export function certificatesToIssueWhere(access: OrgAccess) {
  return {
    course: { organizationId: access.organizationId },
    status: "COMPLETED" as const,
    certificate: { is: null },
  };
}

export async function getOrgPendientes(access: OrgAccess): Promise<OrgPendientesData> {
  assertOrgAdmin(access);
  const [payments, toGrade, toGradeCount, certificatesCount] = await Promise.all([
    getPaymentsToConfirm(access),
    pendingSubmissions(access, TO_GRADE_TAKE),
    db.submission.count({ where: { status: "PENDING", enrollment: staffEnrollmentScope(access) } }),
    db.enrollment.count({ where: certificatesToIssueWhere(access) }),
  ]);
  return {
    payments,
    toGrade: toGrade.map(toPendingRow),
    toGradeCount,
    oldestSubmittedAt: toGrade[0]?.submittedAt ?? null,
    certificatesCount,
  };
}
