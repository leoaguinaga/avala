/** robots.txt: se indexa el sitio público; no las matrículas, las verificaciones ni las Actions. */
import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site, url }) => {
  const origin = (site ?? url).origin;
  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /v/",
    "Disallow: /m/",
    "Disallow: /_actions/",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
