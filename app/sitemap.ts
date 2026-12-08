import type { MetadataRoute } from "next";
import { listPublicOrganizationsAndCoursesForSitemap } from "@/server/services/organization.service";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://avala.pe"
  ).replace(/\/$/, "");

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
  ];

  // Solo / y organizaciones y cursos públicos; nunca perfiles ni verificaciones
  const orgs = await listPublicOrganizationsAndCoursesForSitemap();

  for (const org of orgs) {
    entries.push({
      url: `${baseUrl}/o/${org.slug}`,
      lastModified: org.updatedAt,
      changeFrequency: "daily",
      priority: 0.8,
    });

    for (const course of org.courses) {
      entries.push({
        url: `${baseUrl}/o/${org.slug}/cursos/${course.slug}`,
        lastModified: course.updatedAt,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  }

  return entries;
}
