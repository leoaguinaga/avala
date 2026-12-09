import "server-only";
import { cache } from "react";
import { db } from "@/server/db";
import { getActiveOrganizationId } from "@/server/org-context";
import {
  AuthorizationError,
  ORG_STAFF_ROLES,
  assertOrgRole,
  panelKindFor,
  requireAuth,
  type OrgAccess,
  type OrgMemberRole,
  type PanelKind,
  type SessionContext,
} from "@/server/policies";

/**
 * Carga el rol del usuario en una organización (plan 004 §1). Es la única puerta entre la sesión y
 * las políticas de `server/policies.ts`.
 */

/**
 * Rol de un usuario en una organización. Memoizado por petición: layout, página y loaders preguntan
 * lo mismo varias veces en un render.
 */
const memberRole = cache(async (organizationId: string, userId: string) => {
  const m = await db.organizationMember.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
    select: { role: true },
  });
  return (m?.role as OrgMemberRole | undefined) ?? null;
});

/**
 * Espacios del usuario (sus membresías, de la más antigua a la más nueva) y su organización por
 * defecto, en una sola consulta. Memoizado por petición.
 */
export const userSpaces = cache(async (userId: string) => {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: {
      defaultOrganizationId: true,
      memberships: {
        select: { organizationId: true, role: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  return {
    defaultOrganizationId: u?.defaultOrganizationId ?? null,
    memberships: (u?.memberships ?? []).map((m) => ({
      organizationId: m.organizationId,
      role: m.role as OrgMemberRole,
    })),
  };
});

/** Rol en la organización, o `null` si no es miembro. */
export async function loadOrgAccess(
  session: SessionContext | null | undefined,
  organizationId: string | null | undefined,
): Promise<OrgAccess | null> {
  const user = requireAuth(session);
  if (!organizationId) return null;
  const role = await memberRole(organizationId, user.id);
  if (!role) return null;
  return { user, organizationId, role };
}

/** Exige uno de los roles en esa organización. Sin rol → 403. */
export async function requireOrgRole(
  session: SessionContext | null | undefined,
  organizationId: string | null | undefined,
  roles: OrgMemberRole[] = ORG_STAFF_ROLES,
): Promise<OrgAccess> {
  const access = await loadOrgAccess(session, organizationId);
  assertOrgRole(access, roles);
  return access as OrgAccess;
}

/**
 * Organización activa: la de la cookie de `/elegir-espacio`; si no hay, la elegida por defecto; si
 * tampoco, la primera donde es del equipo (o la primera a secas).
 */
export async function getActiveOrgAccess(
  session: SessionContext | null | undefined,
): Promise<OrgAccess | null> {
  const user = requireAuth(session);
  const fromCookie = await getActiveOrganizationId();
  if (fromCookie) {
    const access = await loadOrgAccess(session, fromCookie);
    if (access) return access;
  }

  const { memberships, defaultOrganizationId } = await userSpaces(user.id);
  if (memberships.length === 0) return null;

  const chosen =
    memberships.find((m) => m.organizationId === defaultOrganizationId) ??
    memberships.find((m) => m.role !== "STUDENT") ??
    memberships[0];
  return { user, organizationId: chosen.organizationId, role: chosen.role };
}

/** Organización activa con uno de los roles pedidos (por defecto, cualquiera del equipo). */
export async function requireActiveOrgRole(
  session: SessionContext | null | undefined,
  roles: OrgMemberRole[] = ORG_STAFF_ROLES,
): Promise<OrgAccess> {
  const access = await getActiveOrgAccess(session);
  if (!access) {
    throw new AuthorizationError("Elige una organización para continuar", 403);
  }
  assertOrgRole(access, roles);
  return access;
}

/** Panel que le toca en la organización activa: organización, docente o alumno. */
export async function getActivePanelKind(
  session: SessionContext | null | undefined,
): Promise<PanelKind> {
  const access = await getActiveOrgAccess(session);
  return access ? panelKindFor(access.role) : "student";
}
