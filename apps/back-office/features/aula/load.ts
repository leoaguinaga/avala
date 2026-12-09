import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { getActivePanelKind } from "@/server/org-access";
import { getCourseAula } from "@/server/services/student-aula.service";

/** Sesión del aula; sin sesión → /ingresar con regreso. Memoizada por petición. */
export const requireAulaSession = cache(async (from = "/aula") => {
  const session = await getSession();
  if (!session) redirect(`/ingresar?from=${encodeURIComponent(from)}`);
  return session;
});

/** ¿Quien entra es alumno en la organización activa? El equipo sigue en el aula legacy (plan 004 §3). */
export const isStudentView = cache(async () => {
  const session = await getSession();
  if (!session) return false;
  return (await getActivePanelKind(session)) === "student";
});

/** Aula de un curso para el alumno, una sola consulta por petición (layout + página). */
export const loadCourseAula = cache(async (slug: string) => {
  const session = await requireAulaSession(`/aula/cursos/${slug}`);
  return getCourseAula(session, slug);
});
