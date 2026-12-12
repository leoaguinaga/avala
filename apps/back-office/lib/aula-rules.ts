/**
 * Reglas del aula del alumno (plan 005 §1). Funciones puras: sin base de datos ni fecha implícita,
 * para que el servicio, las pantallas y los tests usen exactamente la misma lógica.
 */

import type { BlockWindow } from "@/lib/block-schedule";

const DAY = 86_400_000;
const LIMA_OFFSET = 5 * 3_600_000; // UTC-5 sin horario de verano

// -----------------------------------------------------------------------------
// Bloques
// -----------------------------------------------------------------------------

/**
 * - `past`: ya cerró (sigue visible).
 * - `current`: es el bloque de esta fecha.
 * - `upcoming`: aún no se abre (se muestra cerrado con su fecha).
 * - `open`: el alumno no tiene grupo con fechas; todo está abierto.
 */
export type BlockState = "past" | "current" | "upcoming" | "open";

export function blockStates(windows: (BlockWindow | null)[], at: Date): BlockState[] {
  const t = at.getTime();
  return windows.map((w) => {
    if (!w) return "open";
    if (t < w.opensAt.getTime()) return "upcoming";
    if (t > w.closesAt.getTime()) return "past";
    return "current";
  });
}

export const isBlockOpen = (state: BlockState) => state !== "upcoming";

// -----------------------------------------------------------------------------
// Plazos
// -----------------------------------------------------------------------------

/** Fin del día (23:59:59 en Lima) del día que cae `days` días después de `from`. */
export function endOfLimaDayAfter(from: Date, days: number): Date {
  const limaMidnight = Math.floor((from.getTime() - LIMA_OFFSET) / DAY) * DAY + LIMA_OFFSET;
  return new Date(limaMidnight + (days + 1) * DAY - 1000);
}

/** Plazo de una tarea: apertura de su bloque + `dueDays`. Sin bloque con fecha o sin plazo: null. */
export function taskDueAt(blockOpensAt: Date | null, dueDays: number | null): Date | null {
  if (!blockOpensAt || dueDays == null || dueDays < 0) return null;
  return endOfLimaDayAfter(blockOpensAt, dueDays);
}

// -----------------------------------------------------------------------------
// Evaluaciones
// -----------------------------------------------------------------------------

export type AssessmentKind = "EXAM" | "QUIZ" | "TASK";
export type SubmissionStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface SubmissionLike {
  status: SubmissionStatus;
  score: number | null;
}

/**
 * Estado de una evaluación para el alumno:
 * - `locked`: su bloque aún no se abre.
 * - `unavailable`: quiz o examen sin banco de preguntas (aún no se puede rendir en Avala).
 * - `todo` / `overdue`: sin entregar, dentro o fuera de plazo (fuera de plazo igual se puede entregar).
 * - `submitted`: entregada, en revisión.
 * - `approved`: nota igual o mayor a la mínima.
 * - `observed`: calificada por debajo de la mínima u observada; se puede reenviar.
 */
export type AssessmentState =
  "locked" | "unavailable" | "todo" | "overdue" | "submitted" | "approved" | "observed";

export function isApproved(sub: SubmissionLike | null | undefined, passingScore: number): boolean {
  if (!sub) return false;
  return sub.status === "APPROVED" || (sub.score != null && sub.score >= passingScore);
}

export function assessmentState(params: {
  kind: AssessmentKind;
  blockOpen: boolean;
  dueAt: Date | null;
  passingScore: number;
  submission: SubmissionLike | null;
  now: Date;
}): AssessmentState {
  const { kind, blockOpen, dueAt, passingScore, submission, now } = params;
  if (submission) {
    if (isApproved(submission, passingScore)) return "approved";
    if (submission.status === "REJECTED" || submission.score != null) return "observed";
    return "submitted";
  }
  if (!blockOpen) return "locked";
  if (kind !== "TASK") return "unavailable";
  if (dueAt && now.getTime() > dueAt.getTime()) return "overdue";
  return "todo";
}

/**
 * ¿Puede entregar ahora? Solo tareas con el bloque abierto y sin una entrega aprobada. Mientras está
 * en revisión puede reemplazarla.
 */
export function canSubmit(state: AssessmentState, kind: AssessmentKind): boolean {
  return kind === "TASK" && state !== "locked" && state !== "approved" && state !== "unavailable";
}

// -----------------------------------------------------------------------------
// Certificado
// -----------------------------------------------------------------------------

export interface CertificateRule {
  lessons: boolean;
  quizzes: boolean;
  tasks: boolean;
  exam: boolean;
}

export interface RequirementAssessment {
  id: string;
  title: string;
  kind: AssessmentKind;
  required: boolean;
  approved: boolean;
}

export interface Requirement {
  key: "lessons" | "quizzes" | "tasks" | "exam" | "grade";
  label: string;
  done: boolean;
  /** «8 de 12» · «Falta: Tarea 2» */
  detail: string;
}

export interface CertificateProgress {
  items: Requirement[];
  /** Lo que falta, en el orden en que se muestra («te falta: …»). */
  missing: string[];
  met: boolean;
}

/**
 * Requisitos del certificado según la regla del curso (P4 y P3c). Las tareas y quizzes que cuentan
 * son los marcados como obligatorios; el examen cuenta siempre. Un requisito sin elementos (p. ej. un
 * curso sin examen) no se exige. Con `grade`, además, la nota final debe llegar a la mínima.
 */
export function certificateProgress(params: {
  rule: CertificateRule;
  lessons: { total: number; reviewed: number };
  assessments: RequirementAssessment[];
  /** Nota final mínima del curso (P3c) y la nota final actual (`finalScore`). */
  grade?: { min: number; value: number | null };
}): CertificateProgress {
  const { rule, lessons, assessments, grade } = params;
  const items: Requirement[] = [];
  const missing: string[] = [];

  if (rule.lessons && lessons.total > 0) {
    const done = lessons.reviewed >= lessons.total;
    items.push({
      key: "lessons",
      label: "Revisar todos los recursos",
      done,
      detail: `${Math.min(lessons.reviewed, lessons.total)} de ${lessons.total}`,
    });
    if (!done) missing.push(`revisar ${lessons.total - lessons.reviewed} recursos`);
  }

  const group = (key: Requirement["key"], label: string, list: RequirementAssessment[]) => {
    if (list.length === 0) return;
    const pending = list.filter((a) => !a.approved);
    items.push({
      key,
      label,
      done: pending.length === 0,
      detail:
        pending.length === 0
          ? `${list.length} de ${list.length}`
          : `Falta: ${pending.map((a) => a.title).join(", ")}`,
    });
    missing.push(...pending.map((a) => a.title));
  };

  if (rule.quizzes)
    group(
      "quizzes",
      "Aprobar los quizzes",
      assessments.filter((a) => a.kind === "QUIZ" && a.required),
    );
  if (rule.tasks)
    group(
      "tasks",
      "Aprobar las tareas obligatorias",
      assessments.filter((a) => a.kind === "TASK" && a.required),
    );
  if (rule.exam)
    group(
      "exam",
      "Aprobar el examen final",
      assessments.filter((a) => a.kind === "EXAM"),
    );

  // Nota final: solo si hay algo que califica en la regla (si no, no hay nota que exigir).
  if (grade && grade.min > 0 && items.some((i) => i.key !== "lessons")) {
    const done = grade.value != null && grade.value >= grade.min;
    items.push({
      key: "grade",
      label: `Nota final de al menos ${grade.min}`,
      done,
      detail: grade.value == null ? "Aún sin nota" : `${grade.value}/20`,
    });
    if (!done) missing.push(`llegar a ${grade.min} de nota final`);
  }

  return { items, missing, met: items.every((i) => i.done) };
}

export interface ScoredAssessment {
  id: string;
  kind: AssessmentKind;
  passingScore: number;
}

export interface ScoredSubmission {
  assessmentId: string;
  score: number | null;
  status: SubmissionStatus;
}

/**
 * Nota final (0–20): la del examen aprobado si hay; si no, el promedio de las evaluaciones
 * aprobadas con nota (la mejor de cada una). `null` si no hay ninguna.
 */
export function finalScore(
  assessments: ScoredAssessment[],
  submissions: ScoredSubmission[],
): number | null {
  const best = new Map<string, number>();
  for (const s of submissions) {
    const a = assessments.find((x) => x.id === s.assessmentId);
    if (!a || s.score == null || !isApproved(s, a.passingScore)) continue;
    best.set(a.id, Math.max(best.get(a.id) ?? 0, s.score));
  }
  const exam = assessments.find((a) => a.kind === "EXAM" && best.has(a.id));
  if (exam) return best.get(exam.id)!;
  if (best.size === 0) return null;
  const scores = [...best.values()];
  return Math.round(scores.reduce((t, n) => t + n, 0) / scores.length);
}

/** «te falta: Tarea 2 y revisar 3 recursos» */
export function missingSentence(missing: string[]): string {
  if (missing.length === 0) return "";
  if (missing.length === 1) return missing[0];
  return `${missing.slice(0, -1).join(", ")} y ${missing[missing.length - 1]}`;
}
