import { meResponse, type MeResponse } from "@avala/contracts";
import { ok, route } from "@/server/api/respond";
import { auth } from "@/server/auth";
import { firstNameOf } from "@/lib/first-name";

/**
 * ¿Hay sesión? Lo consulta el navegador desde el sitio público para mostrar «Ir a mi aula» en vez
 * de «Ingresar». Petición entre orígenes con cookies: solo se permite el origen del Front-Office.
 */
function cors(req: Request): Record<string, string> {
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const origin = req.headers.get("origin");
  if (!site || origin !== site) return { Vary: "Origin" };
  return {
    "Access-Control-Allow-Origin": site,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    Vary: "Origin",
  };
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "AV";
}

export const GET = route(async (req) => {
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  const body: MeResponse = {
    user: session?.user
      ? { firstName: firstNameOf(session.user.name), initials: initials(session.user.name) }
      : null,
  };
  const res = ok(meResponse, body);
  for (const [k, v] of Object.entries(cors(req))) res.headers.set(k, v);
  return res;
});

export function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: cors(req) });
}
