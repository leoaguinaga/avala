// @ts-check
import { defineConfig, envField } from "astro/config";
import react from "@astrojs/react";
import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";

// Sitio público de Avala. Estático por defecto; las páginas con datos vivos declaran
// `export const prerender = false` y se sirven como funciones de Vercel (plan 003).
export default defineConfig({
  // Dominio canónico (sitemap, canonical, OG). SITE_URL en Vercel cuando se fije el dominio
  // definitivo (plan 003 · decisión abierta 3); mientras tanto, avala.pe.
  site: process.env.SITE_URL || "https://avala.pe",
  output: "static",
  adapter: vercel(),
  integrations: [react()],
  // sitemap.xml y robots.txt son endpoints (src/pages): el sitemap lista cursos vivos de la API.
  // Enlaces del Front-Office anterior: /verificar/* pasó a /v/* (/cursos/[id] redirige desde src/pages).
  redirects: {
    "/verificar": { status: 301, destination: "/v" },
    "/verificar/no-encontrado": { status: 301, destination: "/v" },
    "/verificar/[codigo]": { status: 301, destination: "/v/[codigo]" },
  },
  vite: {
    plugins: [tailwindcss()],
  },
  server: { port: 4321 },
  env: {
    schema: {
      // Back-Office (API /api/v1). Solo lo usa el servidor de Astro.
      AVALA_API_URL: envField.string({
        context: "server",
        access: "secret",
        default: "http://localhost:3000",
      }),
      // Clave compartida con el Back-Office (X-Avala-Service-Key).
      AVALA_SERVICE_KEY: envField.string({ context: "server", access: "secret", optional: true }),
      // Origen público del Back-Office: «Ingresar», PDF e imágenes OG se enlazan directo.
      PUBLIC_APP_URL: envField.string({
        context: "client",
        access: "public",
        default: "http://localhost:3000",
      }),
    },
  },
});
