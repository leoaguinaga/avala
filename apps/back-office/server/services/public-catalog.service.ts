import "server-only";
import { db } from "@/server/db";
import type { PublicCourseCard } from "@/features/catalog/public-types";

const FEW_SEATS = 5;
const NEW_DAYS = 45;
/** Estados que ocupan un cupo del grupo (igual que en course-page.service.ts). */
const SEAT_STATUSES = ["PENDING", "OBSERVED", "ACTIVE", "COMPLETED"] as const;

export function orgInitials(name: string, initials?: string | null): string {
  if (initials) return initials;
  return (
    name
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "AV"
  );
}

/** Cursos publicados con su próximo grupo abierto. Si se pasa organizationId, solo los de esa organización. */
export async function listPublicCourseCards(organizationId?: string): Promise<PublicCourseCard[]> {
  const now = new Date();
  const courses = await db.course.findMany({
    where: { published: true, ...(organizationId ? { organizationId } : {}) },
    orderBy: { createdAt: "desc" },
    include: {
      organization: { select: { slug: true, name: true, initials: true, accentColor: true } },
      groups: {
        where: { published: true, cancelledAt: null },
        orderBy: { startsAt: "asc" },
        include: {
          _count: { select: { enrollments: { where: { status: { in: [...SEAT_STATUSES] } } } } },
        },
      },
    },
  });

  return courses.map((c) => {
    const activeGroups = c.groups
      .filter((g) => (g.endsAt ?? g.startsAt) >= now)
      .map((g) => {
        const seatsLeft = g.seats != null ? Math.max(0, g.seats - g._count.enrollments) : null;
        const closesAt = g.enrollmentClosesAt ?? g.startsAt;
        return {
          ...g,
          seatsLeft,
          open: closesAt > now && seatsLeft !== 0,
        };
      });
    const openGroup = activeGroups.find((g) => g.open) ?? null;
    const g = openGroup ?? activeGroups[0] ?? null;
    const enrollmentOpen = activeGroups.length === 0 || openGroup !== null;
    const seatsLeft = g ? g.seatsLeft : null;
    const isNew =
      /nuevo/i.test(c.badge ?? "") || now.getTime() - c.createdAt.getTime() < NEW_DAYS * 86_400_000;
    const price = g?.pricePen ?? c.pricePen;
    return {
      id: c.id,
      slug: c.slug,
      title: c.title,
      category: c.category,
      hours: c.hours,
      modality: g?.modality ?? c.modality,
      pricePen: price != null ? Number(price) : null,
      tag:
        openGroup && seatsLeft != null && seatsLeft > 0 && seatsLeft <= FEW_SEATS
          ? "few"
          : isNew
            ? "new"
            : null,
      seatsLeft,
      nextStart: g ? g.startsAt.toISOString() : null,
      enrollmentOpen,
      org: {
        slug: c.organization.slug,
        name: c.organization.name,
        initials: orgInitials(c.organization.name, c.organization.initials),
        color: c.organization.accentColor || "#2A2A28",
      },
    } satisfies PublicCourseCard;
  });
}

/** Catálogo de una organización por su slug. `null` si la organización no existe. */
export async function listPublicCourseCardsByOrgSlug(
  slug: string,
): Promise<PublicCourseCard[] | null> {
  const org = await db.organization.findUnique({ where: { slug }, select: { id: true } });
  return org ? listPublicCourseCards(org.id) : null;
}

export async function getPublicOrganization(slug: string) {
  const org = await db.organization.findUnique({ where: { slug } });
  if (!org) return null;
  const [courses, issued, first, signers] = await Promise.all([
    listPublicCourseCards(org.id),
    db.certificate.count({
      where: {
        revokedAt: null,
        status: { not: "REVOKED" },
        enrollment: { course: { organizationId: org.id } },
      },
    }),
    db.certificate.findFirst({
      where: { enrollment: { course: { organizationId: org.id } } },
      orderBy: { issuedAt: "asc" },
      select: { issuedAt: true },
    }),
    db.orgSigner.findMany({
      where: { organizationId: org.id },
      orderBy: { order: "asc" },
      take: 2,
      select: { name: true, role: true },
    }),
  ]);
  return {
    org: {
      slug: org.slug,
      name: org.name,
      ruc: org.ruc,
      tagline: org.tagline,
      color: org.accentColor || "#2A2A28",
      initials: orgInitials(org.name, org.initials),
      logoUrl: org.logoUrl,
      city: org.city,
      phone: org.contactPhone,
    },
    courses,
    signers,
    stats: {
      activeCourses: courses.length,
      certificatesIssued: issued,
      firstYear: first ? first.issuedAt.getFullYear() : (org.foundedYear ?? null),
    },
  };
}
