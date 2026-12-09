import "server-only";

import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { getActiveOrgAccess } from "@/server/org-access";
import { AuthorizationError, isOrgStaff } from "@/server/policies";
import { requireVisibleCourse } from "@/server/services/teacher-panel.service";

/**
 * Acceso al panel docente desde páginas y layouts. Sin sesión → /ingresar; si en la organización
 * activa es alumno → /aula. Memoizado por petición.
 */
export const requirePanelAccess = cache(async () => {
  const session = await getSession();
  if (!session) redirect("/ingresar?from=/docente");
  const access = await getActiveOrgAccess(session);
  if (!access || !isOrgStaff(access)) redirect("/aula");
  return { session, access };
});

/** Curso del panel por slug; 404 si no es visible para quien entra. */
export const requirePanelCourse = cache(async (slug: string) => {
  const { access } = await requirePanelAccess();
  try {
    return await requireVisibleCourse(access, slug);
  } catch (err) {
    if (err instanceof AuthorizationError) notFound();
    throw err;
  }
});
