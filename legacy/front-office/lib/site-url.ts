/**
 * URL del sitio público (catálogo, verificar, para organizaciones).
 * Hoy es esta misma app: cadena vacía = rutas relativas. Cuando lo público pase a otro
 * proyecto (Astro), basta con definir NEXT_PUBLIC_SITE_URL, por ejemplo https://avala.pe.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");

export const siteHref = (path: string) => `${SITE_URL}${path}`;
