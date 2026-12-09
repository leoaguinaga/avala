import type { APIRoute } from "astro";
import { AVALA_API_URL } from "astro:env/server";
import { PUBLIC_APP_URL } from "astro:env/client";
import { sessionCookie } from "../../lib/session";

export const prerender = false;

/**
 * «Cerrar sesión» desde el sitio público. Pide al Back-Office cerrar la sesión (con la cookie del
 * visitante) y devuelve sus Set-Cookie, que borran la cookie del dominio padre. Luego, al inicio.
 */
export const POST: APIRoute = async ({ request }) => {
  const headers = new Headers({ location: "/", "cache-control": "no-store" });
  const cookie = sessionCookie(request);
  if (cookie) {
    try {
      const res = await fetch(`${AVALA_API_URL.replace(/\/$/, "")}/api/auth/sign-out`, {
        method: "POST",
        headers: {
          cookie,
          // Better Auth exige un origen de confianza en las peticiones con cookie.
          origin: PUBLIC_APP_URL.replace(/\/$/, ""),
          "content-type": "application/json",
        },
        body: "{}",
      });
      for (const c of res.headers.getSetCookie()) headers.append("set-cookie", c);
    } catch {
      // Si el Back-Office no responde, la sesión vence sola; igual volvemos al inicio.
    }
  }
  return new Response(null, { status: 303, headers });
};
