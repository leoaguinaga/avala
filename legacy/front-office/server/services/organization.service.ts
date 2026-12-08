import "server-only";
import { db } from "@/server/db";
import type { PublicOrgCourseItem } from "@/features/organizations/types";

export type { PublicOrgCourseItem };

export interface PublicOrganizationDto {
  id: string;
  slug: string;
  name: string;
  legalName: string | null;
  ruc: string | null;
  tagline: string | null;
  accentColor: string;
  initials: string | null;
  logoUrl: string | null;
  city: string | null;
  contactEmail: string | null;
  foundedYear: number | null;
  stats: {
    activeCoursesCount: number;
    certificatesIssuedCount: number;
    yearsIssuing: number;
  };
  courses: PublicOrgCourseItem[];
}

export interface PublicOrganizationCourseDetailDto {
  organization: {
    id: string;
    slug: string;
    name: string;
    legalName: string | null;
    ruc: string | null;
    tagline: string | null;
    accentColor: string;
    initials: string | null;
    logoUrl: string | null;
    city: string | null;
    contactEmail: string | null;
  };
  course: {
    id: string;
    slug: string;
    title: string;
    summary: string;
    category: string;
    level: string;
    hours: number;
    lessonsCount: number;
    pricePen: number | null;
    modality: string;
    badge: string | null;
    coverUrl: string | null;
    instructorName: string;
    instructorBio: string | null;
    passingScore: number | null;
    modules: {
      id: string;
      title: string;
      order: number;
      lessons: {
        id: string;
        title: string;
        durationMin: number;
        kind: "VIDEO" | "DOCUMENT" | "LINK" | "LIVE";
      }[];
    }[];
  };
}

export async function getPublicOrganizationBySlug(
  slug: string
): Promise<PublicOrganizationDto | null> {
  const org = await db.organization.findUnique({
    where: { slug },
    include: {
      courses: {
        where: { published: true },
        orderBy: { createdAt: "desc" },
        include: {
          modules: {
            include: { _count: { select: { lessons: true } } },
          },
          assessments: {
            select: { passingScore: true },
            take: 1,
          },
        },
      },
    },
  });

  if (!org) return null;

  const certificatesIssuedCount = await db.certificate.count({
    where: {
      status: { not: "REVOKED" },
      revokedAt: null,
      enrollment: {
        course: { organizationId: org.id },
      },
    },
  });

  const currentYear = new Date().getFullYear();
  const yearsIssuing =
    org.foundedYear && org.foundedYear <= currentYear
      ? currentYear - org.foundedYear
      : 0;

  return {
    id: org.id,
    slug: org.slug,
    name: org.name,
    legalName: org.legalName,
    ruc: org.ruc,
    tagline: org.tagline,
    accentColor: org.accentColor || "#2A2A28",
    initials: org.initials,
    logoUrl: org.logoUrl,
    city: org.city,
    contactEmail: org.contactEmail,
    foundedYear: org.foundedYear,
    stats: {
      activeCoursesCount: org.courses.length,
      certificatesIssuedCount,
      yearsIssuing,
    },
    courses: org.courses.map((c) => {
      const lessonsCount = c.modules.reduce(
        (acc, m) => acc + m._count.lessons,
        0
      );
      return {
        id: c.id,
        slug: c.slug,
        title: c.title,
        summary: c.summary,
        category: c.category,
        level: c.level,
        hours: c.hours,
        lessonsCount,
        passingScore: c.assessments[0]?.passingScore ?? null,
        pricePen: c.pricePen !== null ? Number(c.pricePen) : null,
        modality: c.modality,
        badge: c.badge,
        coverUrl: c.coverUrl,
      };
    }),
  };
}

export async function getOrganizationCourseBySlug(
  orgSlug: string,
  courseSlug: string
): Promise<PublicOrganizationCourseDetailDto | null> {
  const course = await db.course.findFirst({
    where: {
      slug: courseSlug,
      published: true,
      organization: { slug: orgSlug },
    },
    include: {
      organization: true,
      instructor: true,
      modules: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
            select: { id: true, title: true, durationMin: true, kind: true },
          },
        },
      },
      assessments: {
        select: { passingScore: true },
        take: 1,
      },
    },
  });

  if (!course || !course.organization) return null;

  const org = course.organization;
  const lessonsCount = course.modules.reduce(
    (acc, m) => acc + m.lessons.length,
    0
  );

  return {
    organization: {
      id: org.id,
      slug: org.slug,
      name: org.name,
      legalName: org.legalName,
      ruc: org.ruc,
      tagline: org.tagline,
      accentColor: org.accentColor || "#2A2A28",
      initials: org.initials,
      logoUrl: org.logoUrl,
      city: org.city,
      contactEmail: org.contactEmail,
    },
    course: {
      id: course.id,
      slug: course.slug,
      title: course.title,
      summary: course.summary,
      category: course.category,
      level: course.level,
      hours: course.hours,
      lessonsCount,
      pricePen: course.pricePen !== null ? Number(course.pricePen) : null,
      modality: course.modality,
      badge: course.badge,
      coverUrl: course.coverUrl,
      instructorName: course.instructor.name,
      instructorBio: course.instructor.institution,
      passingScore: course.assessments[0]?.passingScore ?? null,
      modules: course.modules.map((m) => ({
        id: m.id,
        title: m.title,
        order: m.order,
        lessons: m.lessons,
      })),
    },
  };
}

export async function listPublicOrganizationsAndCoursesForSitemap() {
  try {
    const orgs = await db.organization.findMany({
      select: {
        slug: true,
        updatedAt: true,
        courses: {
          where: { published: true },
          select: { slug: true, updatedAt: true },
        },
      },
    });
    return orgs;
  } catch {
    return [];
  }
}
