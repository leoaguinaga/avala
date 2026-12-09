"use server";

import { actionErrorMessage } from "@/server/log";
import { recordAuditSafe } from "@/server/audit";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth, getSession } from "@/server/auth";
import {
  reportPlatformProblem,
  requestPanelAccountDeletion,
  updatePanelNotify,
  type PanelNotifyChannel,
  type PanelNotifyKey,
} from "@/server/services/panel-account.service";

/** Acciones de la ventana Cuenta del panel (Figma 07, PC1–PC3). */

export type AccountResult = { success: true } | { success: false; error: string };

async function run(
  fn: (session: NonNullable<Awaited<ReturnType<typeof getSession>>>) => Promise<unknown>,
): Promise<AccountResult> {
  try {
    const session = await getSession();
    if (!session) return { success: false, error: "Tu sesión terminó. Vuelve a ingresar." };
    await fn(session);
    revalidatePath("/panel", "layout");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: actionErrorMessage("cuenta", err, "No se pudo guardar. Intenta de nuevo."),
    };
  }
}

export async function updatePanelNotifyAction(
  key: PanelNotifyKey,
  channel: PanelNotifyChannel,
  value: boolean,
) {
  return run((s) => updatePanelNotify(s, key, channel, value));
}

export async function requestPanelDeletionAction(reason: string) {
  return run((s) => requestPanelAccountDeletion(s, reason));
}

export async function reportProblemAction(message: string, screenshotKey: string | null) {
  return run((s) => reportPlatformProblem(s, { message, screenshotKey }));
}

/** Cierra una sesión abierta en otro dispositivo (Seguridad · Dónde has iniciado sesión). */
export async function revokeSessionAction(sessionId: string): Promise<AccountResult> {
  try {
    const h = await headers();
    const current = await auth.api.getSession({ headers: h });
    if (!current) return { success: false, error: "Tu sesión terminó. Vuelve a ingresar." };
    const sessions = await auth.api.listSessions({ headers: h });
    const target = sessions.find((x) => x.id === sessionId);
    if (!target) return { success: false, error: "Esa sesión ya estaba cerrada." };
    if (target.token === current.session.token) {
      return { success: false, error: "Para salir de este dispositivo usa «Cerrar sesión»." };
    }
    await auth.api.revokeSession({ headers: h, body: { token: target.token } });
    await recordAuditSafe({
      actorId: current.user.id,
      action: "REVOKE_SESSION",
      target: { type: "Session", id: target.id },
    });
    return { success: true };
  } catch (err) {
    return { success: false, error: actionErrorMessage("cuenta", err, "No se pudo cerrar") };
  }
}
