// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";

// Sitio público de Avala. Estático por defecto; las páginas con datos vivos declaran
// `export const prerender = false` y se sirven como funciones de Vercel (plan 003).
export default defineConfig({
  // Dominio definitivo pendiente (plan 003 · decisión abierta 3).
  site: "https://avala.pe",
  output: "static",
  adapter: vercel(),
  integrations: [react(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
  server: { port: 4321 },
});
