import { safeReturnTo } from "@/lib/safe-return";

/** Reconoce el «volver al curso» de Matricularme (`?from=https://avala.pe/o/{org}/cursos/{curso}`). Sin BD. */
export function parseReturn(from: string | null | undefined) {
  const to = safeReturnTo(from);
  if (!to || !/^https?:/.test(to)) return null;
  const url = new URL(to);
  const m = /^\/o\/([a-z0-9-]{1,120})\/cursos\/([a-z0-9-]{1,120})\/?$/.exec(url.pathname);
  return m ? { url, m } : null;
}

/** ¿Se llega desde «Matricularme»? Sin consultar la BD: decide si se reserva el lugar del aviso. */
export function isCourseReturn(from: string | null | undefined) {
  return parseReturn(from) !== null;
}
