import { z } from "zod";

/** GET /api/v1/public/sitemap */
export const sitemapResponse = z.object({
  orgs: z.array(
    z.object({
      slug: z.string(),
      updatedAt: z.string(),
      courses: z.array(z.object({ slug: z.string(), updatedAt: z.string() })),
    }),
  ),
});
export type SitemapResponse = z.infer<typeof sitemapResponse>;
