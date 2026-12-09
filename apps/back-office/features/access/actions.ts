"use server";

import { actionErrorMessage } from "@/server/log";
import { getSession } from "@/server/auth";
import { setActiveOrganizationCookie } from "@/server/org-context";
import { safeReturnTo, isExternalReturn } from "@/lib/safe-return";
import { siteHref } from "@/lib/site-url";
import {
  acceptInvitationToken,
  getUserOrganizationsForSelector,
  isStudentOnly,
  spacesFor,
  requestPasswordReset,
  resendExpiredInvitation,
  resetPasswordWithToken,
  verifyUserMembershipAndSelectOrg,
} from "@/server/services/access.service";
import type { OrgSelectorItem } from "./types";

export async function acceptInvitationAction(input: { token: string; password: string }) {
  try {
    const res = await acceptInvitationToken(input);
    await setActiveOrganizationCookie(res.organizationId);
    return { success: true, email: res.email };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage("acceso", err, "No se pudo completar la activación de tu cuenta."),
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
      error: actionErrorMessage("acceso", err, "No se pudo reenviar la invitación."),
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

export async function resetPasswordAction(input: { token: string; password: string }) {
  try {
    await resetPasswordWithToken(input);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage("acceso", err, "No se pudo actualizar la contraseña."),
    };
  }
}

export async function selectOrganizationAction(organizationId: string, rememberAsDefault: boolean) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Debes iniciar sesión." };
    }
    const orgId = await verifyUserMembershipAndSelectOrg(
      session,
      organizationId,
      rememberAsDefault,
    );
    await setActiveOrganizationCookie(orgId);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage("acceso", err, "No se pudo seleccionar la organización."),
    };
  }
}

/** Texto de la pantalla «Entrando» para un espacio. */
function enteringCopy(org: OrgSelectorItem | undefined) {
  if (!org) return { lead: "Entrando a tu aula…", note: null };
  return {
    lead: org.isStaff ? `Entrando al panel de ${org.name}…` : "Entrando a tu aula…",
    note: org.summaryLine || null,
  };
}

export type PostLoginState =
  | { kind: "enter"; firstName: string; to: string; lead: string; note: string | null }
  | { kind: "choose"; firstName: string; organizations: OrgSelectorItem[] };

/**
 * Qué hacer justo después de iniciar sesión:
 * - con `from` (p. ej. la página de un curso al pulsar «Matricularme») → volver ahí;
 * - alumno sin cursos → su perfil en el sitio público;
 * - dos o más espacios y ninguno recordado → elegir;
 * - si no, entrar directo (deja fijada la organización activa).
 */
export async function getPostLoginStateAction(
  requestedNext?: string | null,
): Promise<PostLoginState> {
  const next = safeReturnTo(requestedNext);
  const session = await getSession();
  if (!session) {
    return { kind: "enter", firstName: "", to: "/ingresar", lead: "", note: null };
  }

  try {
    const data = await getUserOrganizationsForSelector(session);
    const studentOnly = isStudentOnly(data.organizations);

    if (next && isExternalReturn(next)) {
      return {
        kind: "enter",
        firstName: data.firstName,
        to: next,
        lead: /\/cursos\//.test(next) ? "Volviendo a tu matrícula…" : "Volviendo a Avala…",
        note: null,
      };
    }
    if (!next && studentOnly && data.enrollmentCount === 0) {
      return {
        kind: "enter",
        firstName: data.firstName,
        to: siteHref("/mi-perfil"),
        lead: "Entrando a tu perfil…",
        note: null,
      };
    }
    const spaces = spacesFor(data);
    if (!next && spaces.length >= 2 && !data.defaultOrganizationId) {
      return { kind: "choose", firstName: data.firstName, organizations: spaces };
    }
    const active =
      data.organizations.find((o) => o.organizationId === data.defaultOrganizationId) ??
      data.organizations[0];
    if (active) await setActiveOrganizationCookie(active.organizationId);
    return {
      kind: "enter",
      firstName: data.firstName,
      to: next ?? "/aula",
      ...enteringCopy(active),
    };
  } catch {
    return {
      kind: "enter",
      firstName: "",
      to: next ?? "/aula",
      lead: "Entrando a tu aula…",
      note: null,
    };
  }
}

export async function resolvePostLoginRedirectAction(
  requestedNext?: string | null,
): Promise<string> {
  const next = safeReturnTo(requestedNext);
  if (next) return next;

  try {
    const session = await getSession();
    if (!session) return "/aula";

    const data = await getUserOrganizationsForSelector(session);
    if (data.organizations.length >= 2 && !data.defaultOrganizationId) {
      return "/elegir-espacio";
    }

    const activeOrgId = data.defaultOrganizationId || data.organizations[0]?.organizationId;
    if (activeOrgId) {
      await setActiveOrganizationCookie(activeOrgId);
    }
  } catch {
    // Fallback seguro si no hay memberships todavía
  }

  return "/aula";
}
