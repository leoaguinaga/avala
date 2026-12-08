"use server";

import { getSession } from "@/server/auth";
import { setActiveOrganizationCookie } from "@/server/org-context";
import {
  acceptInvitationToken,
  getUserOrganizationsForSelector,
  requestPasswordReset,
  resendExpiredInvitation,
  resetPasswordWithToken,
  verifyUserMembershipAndSelectOrg,
} from "@/server/services/access.service";

export async function acceptInvitationAction(input: {
  token: string;
  password: string;
}) {
  try {
    const res = await acceptInvitationToken(input);
    await setActiveOrganizationCookie(res.organizationId);
    return { success: true, email: res.email };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo completar la activación de tu cuenta.",
    };
  }
}

export async function resendInvitationAction(token: string) {
  try {
    const res = await resendExpiredInvitation(token);
    return { success: true, emailMasked: res.emailMasked };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo reenviar la invitación.",
    };
  }
}

export async function requestPasswordResetAction(email: string) {
  try {
    await requestPasswordReset(email);
    return { success: true };
  } catch {
    // Nunca revelar fallos específicos de existencia de cuenta
    return { success: true };
  }
}

export async function resetPasswordAction(input: {
  token: string;
  password: string;
}) {
  try {
    await resetPasswordWithToken(input);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo actualizar la contraseña.",
    };
  }
}

export async function selectOrganizationAction(
  organizationId: string,
  rememberAsDefault: boolean
) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Debes iniciar sesión." };
    }
    const orgId = await verifyUserMembershipAndSelectOrg(
      session,
      organizationId,
      rememberAsDefault
    );
    await setActiveOrganizationCookie(orgId);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo seleccionar la organización.",
    };
  }
}

export async function resolvePostLoginRedirectAction(
  requestedNext?: string | null
): Promise<string> {
  if (
    requestedNext &&
    requestedNext.startsWith("/") &&
    !requestedNext.startsWith("//")
  ) {
    return requestedNext;
  }

  try {
    const session = await getSession();
    if (!session) return "/campus";

    const data = await getUserOrganizationsForSelector(session);
    if (data.organizations.length >= 2 && !data.defaultOrganizationId) {
      return "/elegir-organizacion";
    }

    const activeOrgId =
      data.defaultOrganizationId || data.organizations[0]?.organizationId;
    if (activeOrgId) {
      await setActiveOrganizationCookie(activeOrgId);
    }
  } catch {
    // Fallback seguro si no hay memberships todavía
  }

  return "/campus";
}
