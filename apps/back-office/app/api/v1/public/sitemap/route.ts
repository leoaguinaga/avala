import { sitemapResponse } from "@avala/contracts";
import { ok, route } from "@/server/api/respond";
import { listPublicOrganizationsAndCoursesForSitemap } from "@/server/services/organization.service";

// Sin request que leer, Next la prerenderizaría en el build; la caché la decide la CDN (60 s).
export const dynamic = "force-dynamic";

/** Organizaciones y cursos publicados, para el sitemap.xml del Front-Office. */
export const GET = route(async () => {
  const orgs = await listPublicOrganizationsAndCoursesForSitemap();
  return ok(
    sitemapResponse,
    {
      orgs: orgs.map((o) => ({
        slug: o.slug,
        updatedAt: o.updatedAt.toISOString(),
        courses: o.courses.map((c) => ({ slug: c.slug, updatedAt: c.updatedAt.toISOString() })),
      })),
    },
    { cache: "catalog" },
  );
});
