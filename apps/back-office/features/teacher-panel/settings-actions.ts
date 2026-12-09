"use server";

import { log } from "@/server/log";
import { revalidatePath } from "next/cache";
import { getSession } from "@/server/auth";
import { requireActiveOrgRole } from "@/server/org-access";
import { AuthorizationError, ORG_ADMIN_ROLES } from "@/server/policies";
import {
  deleteSigner,
  isSlugAvailable,
  saveSigner,
  transferOrganization,
  updateOrgBrand,
  updateOrgGeneral,
  updateOrgPayments,
} from "@/server/services/org-settings.service";
import {
  cancelTeamInvitation,
  changeTeamRole,
  inviteTeamMember,
  removeTeamMember,
  resendTeamInvitation,
} from "@/server/services/team.service";

/** Configuración de la organización (P9g, P9, P9p, P9c). Solo OWNER/ADMIN; el servicio lo exige. */

export type SettingsResult = { success: true } | { success: false; error: string };

async function orgAccess() {
  const session = await getSession();
  if (!session) throw new Error("Tu sesión terminó. Vuelve a ingresar.");
  return requireActiveOrgRole(session, ORG_ADMIN_ROLES);
}

async function run(fn: (access: Awaited<ReturnType<typeof orgAccess>>) => Promise<unknown>) {
  try {
    await fn(await orgAccess());
    // El nombre, el logo y el color salen en la barra lateral de todo el panel y del aula.
    revalidatePath("/panel", "layout");
    revalidatePath("/aula", "layout");
    return { success: true } as SettingsResult;
  } catch (err) {
    if (!(err instanceof AuthorizationError)) log.error("configuración", "fallo inesperado", err);
    return {
      success: false,
      // Solo los mensajes propios llegan al usuario; un error de la BD queda en el log.
      error:
        err instanceof AuthorizationError ? err.message : "No se pudo guardar. Inténtalo otra vez.",
    } as SettingsResult;
  }
}

export async function saveGeneralAction(input: unknown) {
  return run((a) => updateOrgGeneral(a, input));
}

export async function saveBrandAction(input: unknown) {
  return run((a) => updateOrgBrand(a, input));
}

export async function savePaymentsSettingsAction(input: unknown) {
  return run((a) => updateOrgPayments(a, input));
}

export async function saveSignerAction(signerId: string | null, input: unknown) {
  return run((a) => saveSigner(a, signerId, input));
}

export async function deleteSignerAction(signerId: string) {
  return run((a) => deleteSigner(a, signerId));
}

export async function transferOrganizationAction(memberId: string) {
  return run((a) => transferOrganization(a, memberId));
}

export async function slugAvailableAction(slug: string): Promise<boolean> {
  try {
    return await isSlugAvailable(await orgAccess(), slug);
  } catch {
    return false;
  }
}

// -----------------------------------------------------------------------------
// Equipo (P15, P15i)
// -----------------------------------------------------------------------------

async function runTeam(fn: (access: Awaited<ReturnType<typeof orgAccess>>) => Promise<unknown>) {
  try {
    const out = await fn(await orgAccess());
    revalidatePath("/panel", "layout");
    return { success: true, sent: (out as { sent?: boolean } | undefined)?.sent } as TeamResult;
  } catch (err) {
    if (!(err instanceof AuthorizationError)) log.error("equipo", "fallo inesperado", err);
    return {
      success: false,
      error:
        err instanceof AuthorizationError ? err.message : "No se pudo guardar. Inténtalo otra vez.",
    } as TeamResult;
  }
}

export type TeamResult = { success: true; sent?: boolean } | { success: false; error: string };

export async function inviteMemberAction(input: unknown) {
  return runTeam((a) => inviteTeamMember(a, input));
}
export async function resendInvitationAction(invitationId: string) {
  return runTeam((a) => resendTeamInvitation(a, invitationId));
}
export async function cancelInvitationAction(invitationId: string) {
  return runTeam((a) => cancelTeamInvitation(a, invitationId));
}
export async function changeMemberRoleAction(memberId: string, role: "ADMIN" | "INSTRUCTOR") {
  return runTeam((a) => changeTeamRole(a, memberId, role));
}
export async function removeMemberAction(memberId: string) {
  return runTeam((a) => removeTeamMember(a, memberId));
}
