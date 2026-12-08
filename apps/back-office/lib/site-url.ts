/**
 * URL del sitio público (Front-Office en Astro): catálogo, verificación, perfiles, legales.
 * Sin NEXT_PUBLIC_SITE_URL los enlaces quedan relativos y apuntan a esta app, donde no existen.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");

export const siteHref = (path: string) => `${SITE_URL}${path}`;
