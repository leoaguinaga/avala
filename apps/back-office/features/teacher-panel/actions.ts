"use server";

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
  addTask,
  answerTicket,
  deleteAssessment,
  deleteBlock,
  moveResource,
  observeSubmission,
  renameBlock,
  renameResource,
  saveExamSettings,
  setBlockLabel,
  setCertificateRule,
  toggleTaskRequired,
  updateCourseSummary,
  type ExamSettingsInput,
} from "@/server/services/course-builder.service";
import { gradeAssignment } from "@/server/services/assignment.service";
import type { BlockLabel } from "@/lib/block-schedule";

export type ActionResult = { success: true } | { success: false; error: string };

async function run(fn: () => Promise<unknown>, paths: string[] = []): Promise<ActionResult> {
  try {
    const session = await getSession();
    if (!session) return { success: false, error: "Tu sesión terminó. Vuelve a ingresar." };
    await fn();
    revalidatePath("/docente", "layout");
    for (const p of paths) revalidatePath(p);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "No se pudo guardar" };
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
