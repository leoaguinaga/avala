import type { NextConfig } from "next";

/** Rutas con datos personales: nunca en CDN ni en cachés intermedias (AC-21). */
const PRIVATE_ROUTES = ["/aula/:path*", "/panel/:path*", "/cuenta/:path*", "/invitacion/:path*"];
const NO_STORE = [
  { key: "Cache-Control", value: "private, no-store, no-cache, must-revalidate, max-age=0" },
  { key: "Pragma", value: "no-cache" },
  { key: "Expires", value: "0" },
];

/** Rutas viejas del aula → nuevas (308). Plan 003 · Fase 2. */
const MOVED: Array<[string, string]> = [
  ["/campus", "/aula"],
  ["/campus/:path*", "/aula/:path*"],
  ["/elegir-organizacion", "/elegir-espacio"],
  ["/mi-aprendizaje", "/aula"],
  ["/mi-aprendizaje/cursos", "/aula/cursos"],
  ["/mi-aprendizaje/certificados", "/aula/certificados"],
  ["/mi-aprendizaje/perfil", "/aula/perfil"],
  ["/mi-aprendizaje/ayuda", "/aula/mesa-de-ayuda"],
  ["/mis-certificados", "/aula/certificados"],
  ["/perfil", "/aula/perfil"],
  // Plan 004 §3: el panel es uno solo para docente y organización.
  ["/docente", "/panel"],
  ["/docente/:path*", "/panel/:path*"],
  ["/mesa-de-ayuda", "/aula/mesa-de-ayuda"],
];

// Sin cacheComponents todavía: el código trasplantado usa `export const dynamic = "force-dynamic"`.
// Se activa cuando el aula se rehaga (Fase 7).
const nextConfig: NextConfig = {
  transpilePackages: ["@avala/contracts"],
  experimental: {
    authInterrupts: true,
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "media.certifox.edu" },
      { protocol: "https", hostname: "*.r2.cloudflarestorage.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return PRIVATE_ROUTES.map((source) => ({ source, headers: NO_STORE }));
  },
  async redirects() {
    return MOVED.map(([source, destination]) => ({ source, destination, permanent: true }));
  },
};

export default nextConfig;
