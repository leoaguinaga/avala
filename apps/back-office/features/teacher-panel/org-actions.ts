"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/server/auth";
import { actionErrorMessage } from "@/server/log";
import { getActiveOrgAccess } from "@/server/org-access";
import { AuthorizationError, isOrgStaff } from "@/server/policies";
import {
  assignInstructors,
  createDraftCourse,
  getAssignData,
  updateCertificateSettings,
  updateCourseInfo,
  type AssignData,
} from "@/server/services/course-admin.service";
import { saveEdition } from "@/server/services/course-editions.service";
import {
  enrollInCourse,
  getStudentFile,
  importStudents,
  previewStudentImport,
  resendInvitations,
  resendStudentAccess,
  type StudentFile,
} from "@/server/services/org-students.service";
import { closeTicket } from "@/server/services/org-help.service";
import type { CsvCheckedRow } from "@/lib/csv-import";

/**
 * Acciones de las pantallas de la organización (P2, P2a, P3i, P3c, D2, P5/P6, P16, P17).
 * Devuelven datos cuando la pantalla los necesita (`ActionData`); si no, solo éxito o error.
 */

export type ActionData<T> = { success: true; data: T } | { success: false; error: string };

async function run<T>(
  fn: (session: NonNullable<Awaited<ReturnType<typeof getSession>>>) => Promise<T>,
  opts: { revalidate?: boolean } = {},
): Promise<ActionData<T>> {
  try {
    const session = await getSession();
    if (!session) return { success: false, error: "Tu sesión terminó. Vuelve a ingresar." };
    const data = await fn(session);
    if (opts.revalidate !== false) revalidatePath("/panel", "layout");
    return { success: true, data };
  } catch (err) {
    return { success: false, error: actionErrorMessage("panel", err, "No se pudo guardar") };
  }
}

// P2 · Nuevo curso
export async function createDraftCourseAction() {
  return run((s) => createDraftCourse(s));
}

// P2a · Asignar docente
export async function getAssignDataAction(courseId: string): Promise<ActionData<AssignData>> {
  return run((s) => getAssignData(s, courseId), { revalidate: false });
}
export async function assignInstructorsAction(courseId: string, input: unknown) {
  return run(async (s) => {
    await assignInstructors(s, courseId, input);
    return null;
  });
}

// P3i · Información
export async function updateCourseInfoAction(courseId: string, input: unknown) {
  return run(async (s) => {
    const r = await updateCourseInfo(s, courseId, input);
    return r ?? null;
  });
}

// P3c · Certificado
export async function updateCertificateSettingsAction(courseId: string, input: unknown) {
  return run(async (s) => {
    await updateCertificateSettings(s, courseId, input);
    return null;
  });
}

// D2 · Ediciones (grupos)
export async function saveEditionAction(courseId: string, groupId: string | null, input: unknown) {
  return run((s) => saveEdition(s, courseId, groupId, input));
}

// P6 · Importar alumnos
export async function previewImportAction(
  courseId: string,
  rows: unknown,
): Promise<ActionData<CsvCheckedRow[]>> {
  return run((s) => previewStudentImport(s, courseId, rows), { revalidate: false });
}
export async function importStudentsAction(
  courseId: string,
  groupId: string | null,
  rows: unknown,
) {
  return run((s) => importStudents(s, courseId, groupId, rows));
}

// P5 · Acciones por lote
export async function resendInvitationsAction(
  courseId: string,
  ids: { enrollments: string[]; invitations: string[] },
) {
  return run((s) => resendInvitations(s, courseId, ids), { revalidate: false });
}

// P16f · Ficha del alumno
export async function getStudentFileAction(userId: string): Promise<ActionData<StudentFile>> {
  return run(
    async (s) => {
      const access = await getActiveOrgAccess(s);
      if (!access || !isOrgStaff(access)) throw new AuthorizationError();
      const file = await getStudentFile(access, userId);
      if (!file) throw new AuthorizationError("No encontramos a este alumno", 404);
      return file;
    },
    { revalidate: false },
  );
}
export async function resendStudentAccessAction(enrollmentId: string) {
  return run(
    async (s) => {
      await resendStudentAccess(s, enrollmentId);
      return null;
    },
    { revalidate: false },
  );
}
export async function enrollInCourseAction(
  userId: string,
  courseId: string,
  groupId: string | null,
) {
  return run(async (s) => {
    await enrollInCourse(s, userId, courseId, groupId);
    return null;
  });
}

// P17r · Ayuda
export async function closeTicketAction(ticketId: string) {
  return run(async (s) => {
    await closeTicket(s, ticketId);
    return null;
  });
}
