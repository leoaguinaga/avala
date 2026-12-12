"use server";

import { actionErrorMessage } from "@/server/log";
import { revalidatePath } from "next/cache";
import { getSession } from "@/server/auth";
import {
  addModuleToCourse,
  addLessonToModule,
  deleteLessonFromModule,
  type LessonInput,
} from "@/server/services/course-management.service";
import {
  addQuiz,
  addSession,
  addTask,
  deleteSession,
  moveToSession,
  renameSession,
  answerTicket,
  deleteAssessment,
  deleteBlock,
  moveResource,
  observeSubmission,
  renameBlock,
  renameResource,
  saveResource,
  type ResourceInput,
  saveExamSettings,
  setBlockLabel,
  setCertificateRule,
  toggleTaskRequired,
  updateCourseSummary,
  type ExamSettingsInput,
} from "@/server/services/course-builder.service";
import { gradeAssignment } from "@/server/services/assignment.service";
import {
  confirmEnrollmentPayment,
  extendEnrollmentReservation,
  observeEnrollmentPayment,
  remindEnrollmentReservation,
} from "@/server/services/enrollment.service";
import {
  issueCertificate,
  resendCertificate,
  revokeCertificate,
} from "@/server/services/certificate-management.service";
import { invalidateCertificatePdfCache } from "@/server/services/certificate-pdf.service";
import {
  sendCertificateIssuedEmail,
  sendCertificateRevokedEmail,
} from "@/server/services/access-email.service";
import {
  getCertificateDetail,
  type CertificateDetail,
} from "@/server/services/org-certificates.service";
import { requireActiveOrgRole } from "@/server/org-access";
import { ORG_ADMIN_ROLES } from "@/server/policies";
import type { BlockLabel } from "@/lib/block-schedule";

export type ActionResult = { success: true } | { success: false; error: string };

async function run(fn: () => Promise<unknown>, paths: string[] = []): Promise<ActionResult> {
  try {
    const session = await getSession();
    if (!session) return { success: false, error: "Tu sesión terminó. Vuelve a ingresar." };
    await fn();
    revalidatePath("/panel", "layout");
    for (const p of paths) revalidatePath(p);
    return { success: true };
  } catch (err) {
    return { success: false, error: actionErrorMessage("panel", err, "No se pudo guardar") };
  }
}

async function session() {
  const s = await getSession();
  if (!s) throw new Error("Tu sesión terminó. Vuelve a ingresar.");
  return s;
}

// P3 · Bloques y recursos
export async function setBlockLabelAction(courseId: string, label: BlockLabel) {
  return run(async () => setBlockLabel(await session(), courseId, label));
}

export async function addBlockAction(courseId: string, title: string) {
  return run(async () => addModuleToCourse(await session(), courseId, title));
}

export async function renameBlockAction(moduleId: string, title: string) {
  return run(async () => renameBlock(await session(), moduleId, title));
}

export async function deleteBlockAction(moduleId: string) {
  return run(async () => deleteBlock(await session(), moduleId));
}

export async function addResourceAction(moduleId: string, input: LessonInput) {
  return run(async () => addLessonToModule(await session(), moduleId, input));
}

export async function deleteResourceAction(lessonId: string) {
  return run(async () => deleteLessonFromModule(await session(), lessonId));
}

export async function moveResourceAction(lessonId: string, direction: "up" | "down") {
  return run(async () => moveResource(await session(), lessonId, direction));
}

export async function renameResourceAction(lessonId: string, title: string) {
  return run(async () => renameResource(await session(), lessonId, title));
}

export async function saveResourceAction(lessonId: string, input: ResourceInput) {
  return run(async () => saveResource(await session(), lessonId, input));
}

export async function updateSummaryAction(courseId: string, summary: string) {
  return run(async () => updateCourseSummary(await session(), courseId, summary));
}

// P4 · Evaluaciones
export async function saveExamSettingsAction(courseId: string, input: ExamSettingsInput) {
  return run(async () => saveExamSettings(await session(), courseId, input));
}

export async function addQuizAction(
  courseId: string,
  input: { title: string; moduleId?: string | null },
) {
  return run(async () => addQuiz(await session(), courseId, input));
}

export async function addTaskAction(
  courseId: string,
  input: { title: string; moduleId?: string | null; dueDays?: number | null; description?: string },
) {
  return run(async () => addTask(await session(), courseId, input));
}

export async function deleteAssessmentAction(assessmentId: string) {
  return run(async () => deleteAssessment(await session(), assessmentId));
}

export async function toggleTaskRequiredAction(assessmentId: string) {
  return run(async () => toggleTaskRequired(await session(), assessmentId));
}

export async function setCertificateRuleAction(
  courseId: string,
  rule: { lessons: boolean; quizzes: boolean; tasks: boolean; exam: boolean },
) {
  return run(async () => setCertificateRule(await session(), courseId, rule));
}

// P7 · Calificar
export async function gradeSubmissionAction(input: {
  submissionId: string;
  score: number;
  feedback?: string;
}) {
  return run(async () => gradeAssignment(await session(), input), ["/aula/tareas"]);
}

export async function observeSubmissionAction(submissionId: string, feedback: string) {
  return run(
    async () => observeSubmission(await session(), submissionId, feedback),
    ["/aula/tareas"],
  );
}

// P17d · Ayuda
export async function answerTicketAction(ticketId: string, answer: string) {
  return run(async () => answerTicket(await session(), ticketId, answer), ["/aula/mesa-de-ayuda"]);
}

// P1 · Pagos por confirmar (solo la organización; el servicio lo exige por matrícula)
export type BatchResult = { done: number; failed: { id: string; error: string }[] };

async function batch(ids: string[], fn: (id: string) => Promise<unknown>): Promise<BatchResult> {
  const result: BatchResult = { done: 0, failed: [] };
  const unique = [...new Set(ids)].slice(0, 50);
  // Uno por uno: cada confirmación manda su correo y deja su AuditLog.
  for (const id of unique) {
    try {
      await fn(id);
      result.done++;
    } catch (err) {
      result.failed.push({ id, error: actionErrorMessage("panel", err, "No se pudo guardar") });
    }
  }
  if (result.done > 0) {
    revalidatePath("/panel", "layout");
    revalidatePath("/aula/estudiantes");
  }
  return result;
}

/** Confirma uno o varios pagos. `amountReceived` solo cuando es uno (P11 «Monto recibido»). */
export async function confirmPaymentsAction(
  enrollmentIds: string[],
  amountReceived?: number,
): Promise<BatchResult> {
  const s = await session();
  const amount = enrollmentIds.length === 1 ? amountReceived : undefined;
  return batch(enrollmentIds, (id) => confirmEnrollmentPayment(s, id, undefined, amount));
}

/** Observa uno o varios pagos con el mismo mensaje (P12). */
export async function observePaymentsAction(
  enrollmentIds: string[],
  reason: string,
  amountReceived?: number,
): Promise<BatchResult> {
  const s = await session();
  const amount = enrollmentIds.length === 1 ? amountReceived : undefined;
  return batch(enrollmentIds, (id) =>
    observeEnrollmentPayment(s, { enrollmentId: id, reason, amountReceivedPen: amount }),
  );
}

// P10 · Reservas sin comprobante
export async function extendReservationAction(enrollmentId: string) {
  return run(
    async () => extendEnrollmentReservation(await session(), enrollmentId),
    ["/panel/pagos"],
  );
}

export async function remindReservationAction(enrollmentId: string) {
  return run(async () => remindEnrollmentReservation(await session(), enrollmentId));
}

// P8 · Certificados (solo la organización; los servicios lo exigen por certificado)

/** Emite los certificados elegidos (P8i) y le manda a cada alumno el suyo por correo. */
export async function issueCertificatesAction(enrollmentIds: string[]): Promise<BatchResult> {
  const s = await session();
  const result = await batch(enrollmentIds, async (id) => {
    const r = await issueCertificate(s, id);
    if (!r.isAlreadyIssued) await sendCertificateIssuedEmail(r.code);
  });
  if (result.done > 0) revalidatePath("/aula/certificados");
  return result;
}

export async function resendCertificateAction(code: string) {
  return run(
    async () => resendCertificate(await session(), code, sendCertificateIssuedEmail),
    ["/panel/certificados"],
  );
}

/** Revoca con motivo (P8b): queda en el historial y el alumno recibe un aviso sin el motivo. */
export async function revokeCertificateWithReasonAction(code: string, reason: string) {
  return run(async () => {
    await revokeCertificate(await session(), { code, reason });
    await invalidateCertificatePdfCache(code).catch(() => undefined);
    await sendCertificateRevokedEmail(code);
    revalidatePath(`/verificar/${code}`);
  }, ["/panel/certificados", "/aula/certificados"]);
}

/** Detalle e historial para el panel lateral (P8d). */
export async function certificateDetailAction(
  code: string,
): Promise<{ ok: true; detail: CertificateDetail } | { ok: false; error: string }> {
  try {
    const access = await requireActiveOrgRole(await session(), ORG_ADMIN_ROLES);
    const detail = await getCertificateDetail(access, code);
    return detail ? { ok: true, detail } : { ok: false, error: "Certificado no encontrado" };
  } catch (err) {
    return { ok: false, error: actionErrorMessage("panel", err, "No se pudo cargar") };
  }
}

// Plan 006 · Sesiones del bloque
export async function addSessionAction(moduleId: string, title: string) {
  return run(async () => addSession(await session(), moduleId, title));
}
export async function renameSessionAction(sessionId: string, title: string) {
  return run(async () => renameSession(await session(), sessionId, title));
}
export async function deleteSessionAction(sessionId: string) {
  return run(async () => deleteSession(await session(), sessionId));
}
export async function moveToSessionAction(
  item: { kind: "lesson" | "assessment"; id: string },
  sessionId: string,
) {
  return run(async () => moveToSession(await session(), item, sessionId));
}
