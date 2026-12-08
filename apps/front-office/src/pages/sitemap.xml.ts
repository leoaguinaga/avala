/**
 * sitemap.xml: páginas fijas del sitio, organizaciones y cursos publicados (vía /public/sitemap).
 * Nunca perfiles, matrículas ni verificaciones. Caché compartida de una hora.
 */
import type { APIRoute } from "astro";
import { sitemapResponse } from "@avala/contracts";
import { callApi } from "../lib/api";

export const prerender = false;

const STATIC = [
  { path: "/", freq: "weekly", priority: "1.0" },
  { path: "/cursos", freq: "daily", priority: "0.9" },
  { path: "/para-organizaciones", freq: "monthly", priority: "0.8" },
  { path: "/v", freq: "monthly", priority: "0.6" },
  { path: "/terminos", freq: "yearly", priority: "0.2" },
  { path: "/privacidad", freq: "yearly", priority: "0.2" },
];

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const GET: APIRoute = async ({ site, url }) => {
  const origin = (site ?? url).origin;
  const r = await callApi("/sitemap", sitemapResponse);
  // Si la API falla, el sitemap no se cachea: mejor uno corto unos minutos que uno roto una hora.
  const orgs = r.ok ? r.data.orgs : [];

  const entry = (path: string, freq: string, priority: string, lastmod?: string) =>
    `  <url><loc>${esc(origin + path)}</loc>${lastmod ? `<lastmod>${esc(lastmod)}</lastmod>` : ""}<changefreq>${freq}</changefreq><priority>${priority}</priority></url>`;

  const urls = [
    ...STATIC.map((s) => entry(s.path, s.freq, s.priority)),
    ...orgs.flatMap((o) => [
      entry(`/o/${encodeURIComponent(o.slug)}`, "daily", "0.8", o.updatedAt),
      ...o.courses.map((c) =>
        entry(
          `/o/${encodeURIComponent(o.slug)}/cursos/${encodeURIComponent(c.slug)}`,
          "weekly",
          "0.7",
          c.updatedAt,
        ),
      ),
    ]),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": r.ok
        ? "public, s-maxage=3600, stale-while-revalidate=86400"
        : "public, s-maxage=60",
    },
  });
};
