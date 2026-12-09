"use server";

import { actionErrorMessage } from "@/server/log";
import { recordAuditSafe } from "@/server/audit";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth, getSession } from "@/server/auth";
import { submitAssignment } from "@/server/services/assignment.service";
import { toggleLessonProgress } from "@/server/services/classroom.service";
import { changeUserPassword } from "@/server/services/profile.service";
import {
  askQuestion,
  reportResource,
  requestAccountDeletion,
  updateAccount,
} from "@/server/services/student-aula.service";
import type { AccountSession, QuestionTopic } from "./types";

export type AulaResult<T = undefined> =
  { success: true; data?: T; message?: string } | { success: false; error: string };

async function run<T>(
  fn: (session: NonNullable<Awaited<ReturnType<typeof getSession>>>) => Promise<T>,
) {
  try {
    const session = await getSession();
    if (!session)
      return { success: false as const, error: "Tu sesión terminó. Vuelve a ingresar." };
    const data = await fn(session);
    revalidatePath("/aula", "layout");
    return { success: true as const, data };
  } catch (err) {
    return {
      success: false as const,
      error: actionErrorMessage("aula", err, "No se pudo guardar. Intenta de nuevo."),
    };
  }
}

/** Marca o desmarca un recurso como revisado (solo guía para el alumno, salvo que la regla lo pida). */
export async function setReviewedAction(courseSlug: string, lessonId: string, reviewed: boolean) {
  return run((s) => toggleLessonProgress(s, { courseSlug, lessonId, completed: reviewed }));
}

/** Entrega (o reemplaza) una tarea con un enlace o un texto. */
export async function submitTaskAction(
  enrollmentId: string,
  assessmentId: string,
  content: string,
) {
  return run((s) => submitAssignment(s, { enrollmentId, assessmentId, contentUrlOrText: content }));
}

export async function askQuestionAction(input: {
  courseSlug: string | null;
  topic: QuestionTopic;
  subject: string;
  message: string;
}) {
  return run((s) => askQuestion(s, input));
}

export async function reportResourceAction(courseSlug: string, lessonId: string) {
  return run((s) => reportResource(s, { courseSlug, lessonId }));
}

export async function updateAccountAction(input: {
  phone?: string | null;
  notifyEmail?: boolean;
  notifyWhatsapp?: boolean;
}) {
  return run((s) => updateAccount(s, input));
}

export async function changePasswordAction(currentPassword: string, newPassword: string) {
  return run(async (s) => {
    const res = await changeUserPassword(s, await headers(), { currentPassword, newPassword });
    return res.message;
  });
}

export async function requestDeletionAction(reason: string) {
  return run((s) => requestAccountDeletion(s, reason));
}

/** Sesiones abiertas de la cuenta (Seguridad). */
export async function listSessionsAction(): Promise<AulaResult<AccountSession[]>> {
  try {
    const h = await headers();
    const current = await auth.api.getSession({ headers: h });
    if (!current) return { success: false, error: "Tu sesión terminó. Vuelve a ingresar." };
    const sessions = await auth.api.listSessions({ headers: h });
    return {
      success: true,
      data: sessions
        .map((x) => ({
          id: x.id,
          current: x.token === current.session.token,
          device: deviceName(x.userAgent),
          ip: x.ipAddress ?? null,
          lastActive: new Date(x.updatedAt).toISOString(),
        }))
        .sort(
          (a, b) =>
            Number(b.current) - Number(a.current) || b.lastActive.localeCompare(a.lastActive),
        ),
    };
  } catch (err) {
    return { success: false, error: actionErrorMessage("aula", err, "No se pudo cargar") };
  }
}

/** Cierra las demás sesiones (no la actual). */
export async function revokeOtherSessionsAction(): Promise<AulaResult> {
  try {
    const h = await headers();
    const current = await auth.api.getSession({ headers: h });
    if (!current) return { success: false, error: "Tu sesión terminó. Vuelve a ingresar." };
    await auth.api.revokeOtherSessions({ headers: h });
    await recordAuditSafe({
      actorId: current.user.id,
      action: "REVOKE_OTHER_SESSIONS",
      target: { type: "User", id: current.user.id },
    });
    return { success: true };
  } catch (err) {
    return { success: false, error: actionErrorMessage("aula", err, "No se pudo cerrar") };
  }
}

function deviceName(ua: string | null | undefined): string {
  if (!ua) return "Dispositivo desconocido";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Navegador";
  const os = /iPhone|iPad/.test(ua)
    ? "iPhone"
    : /Android/.test(ua)
      ? "Android"
      : /Mac OS X/.test(ua)
        ? "Mac"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} en ${os}` : browser;
}
