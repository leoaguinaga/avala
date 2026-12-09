/**
 * Sesión del alumno en el sitio público (Fase 6). La cookie la pone el Back-Office (Better Auth) en
 * el dominio padre; aquí solo se reenvía, desde el servidor, a /api/v1/me. Las páginas cacheadas no
 * la leen: el menú de cuenta y la caja de matrícula preguntan a /api/me (endpoint de este sitio).
 */
import { ME_API, meResponse, type MeUser } from "@avala/contracts";
import { callApi, clientIp } from "./api";

type Ctx = { request: Request; readonly clientAddress: string };

/** Cookie del visitante solo si trae una sesión de Better Auth (evita llamadas inútiles). */
export function sessionCookie(request: Request): string | null {
  const cookie = request.headers.get("cookie");
  return cookie && /better-auth\.session_token=/.test(cookie) ? cookie : null;
}

/** Cuenta con sesión, o `null` (sin cookie, sesión vencida o la API no responde). */
export async function getMe(ctx: Ctx): Promise<MeUser | null> {
  const cookie = sessionCookie(ctx.request);
  if (!cookie) return null;
  const r = await callApi("", meResponse, { base: ME_API, cookie, clientIp: clientIp(ctx) });
  return r.ok ? r.data.user : null;
}
