import { SITE_URL } from "./site-url";

/**
 * Destino seguro para «volver a donde estabas» después de ingresar (`?from=`): una ruta de esta app
 * o una URL del sitio público. Cualquier otra cosa se descarta (evita redirecciones abiertas como
 * «//otro-sitio.com» o «https://phishing.pe»).
 */
export function safeReturnTo(raw: string | null | undefined): string | null {
  const v = raw?.trim();
  if (!v) return null;
  if (v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\")) return v;
  if (!SITE_URL) return null;
  try {
    const url = new URL(v);
    return url.origin === new URL(SITE_URL).origin ? url.toString() : null;
  } catch {
    return null;
  }
}

/** ¿El destino está fuera de esta app (en el sitio público)? */
export const isExternalReturn = (to: string) => /^https?:\/\//.test(to);
