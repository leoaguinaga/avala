import type { MetadataRoute } from "next";

/** El Back-Office (app.*) no se indexa: lo público vive en el Front-Office. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
