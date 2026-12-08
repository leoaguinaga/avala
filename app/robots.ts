import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://avala.pe"
  ).replace(/\/$/, "");

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/o/"],
      disallow: ["/v/", "/cuenta/", "/campus/", "/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
