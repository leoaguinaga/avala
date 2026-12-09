import type { APIRoute } from "astro";
import { getMe } from "../../lib/session";

export const prerender = false;

/**
 * ¿Hay sesión de alumno? Lo preguntan el menú de cuenta y la caja de matrícula (islas en páginas
 * cacheadas). Mismo origen: el navegador nunca llama a la API del Back-Office.
 */
export const GET: APIRoute = async (ctx) => {
  const user = await getMe(ctx);
  // El docente o la organización no tienen sesión visible en el sitio público (por ahora).
  const body = { user: user?.isStudent ? user : null };
  return new Response(JSON.stringify(body), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "private, no-store",
    },
  });
};
