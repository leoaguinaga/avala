import "server-only";
import { db } from "@/server/db";
import { orgInitials } from "@/server/services/public-catalog.service";
import type { CoursePageData, CoursePageGroup } from "@/features/course-page/types";

export type {
  CoursePageData,
  CoursePageGroup,
  CoursePageLessonKind,
} from "@/features/course-page/types";

/** Estados que ocupan un cupo del grupo. */
const SEAT_STATUSES = ["PENDING", "OBSERVED", "ACTIVE", "COMPLETED"] as const;

/** "Ing. Milagros Puicón" → "MP" (omite títulos abreviados). */
function personInitials(name: string) {
  const words = name.split(/\s+/).filter((w) => w && !w.endsWith("."));
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase() || "·";
}

function clean(s: string | null | undefined) {
  const v = s?.trim();
  return v ? v : null;
}

/**
 * Datos de la página pública de un curso: curso, temario, grupos abiertos y datos de pago
 * reales de la organización (sin valores de relleno: si faltan, no se muestran).
 */
export async function getCoursePageData(
  orgSlug: string,
  courseSlug: string,
  now = new Date(),
): Promise<CoursePageData | null> {
  const course = await db.course.findFirst({
    where: { slug: courseSlug, published: true, organization: { slug: orgSlug } },
    include: {
      organization: { include: { signers: { orderBy: { order: "asc" }, take: 2 } } },
      instructor: { select: { name: true, institution: true, publicHeadline: true } },
      modules: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
            select: { id: true, title: true, kind: true, durationMin: true },
          },
        },
      },
      assessments: { select: { passingScore: true }, orderBy: { createdAt: "asc" }, take: 1 },
      groups: {
        where: { published: true, cancelledAt: null },
        orderBy: { startsAt: "asc" },
        include: {
          _count: { select: { enrollments: { where: { status: { in: [...SEAT_STATUSES] } } } } },
        },
      },
    },
  });

  if (!course || !course.organization) return null;
  const org = course.organization;
  const coursePrice = course.pricePen !== null ? Number(course.pricePen) : null;

  const groups: CoursePageGroup[] = course.groups
    .filter((g) => (g.endsAt ?? g.startsAt) >= now)
    .map((g) => {
      const seatsLeft = g.seats === null ? null : Math.max(0, g.seats - g._count.enrollments);
      const closesAt = g.enrollmentClosesAt ?? g.startsAt;
      return {
        id: g.id,
        name: g.name,
        startsAt: g.startsAt.toISOString(),
        endsAt: g.endsAt?.toISOString() ?? null,
        scheduleLabel: clean(g.scheduleLabel),
        location: clean(g.location),
        modality: clean(g.modality) ?? course.modality,
        pricePen: g.pricePen !== null ? Number(g.pricePen) : coursePrice,
        seatsLeft,
        open: closesAt > now && seatsLeft !== 0,
      };
    });

  const lessons = course.modules.flatMap((m) => m.lessons);
  const holder = clean(org.yapeHolder) ?? org.legalName ?? org.name;
  const yape = clean(org.yapeNumber);
  const plin = clean(org.plinNumber);
  const account = clean(org.bankAccount);

  return {
    org: {
      slug: org.slug,
      name: org.name,
      initials: org.initials || orgInitials(org.name),
      color: org.accentColor || "#2A2A28",
      tagline: org.tagline,
      ruc: org.ruc,
      city: org.city,
      logoUrl: org.logoUrl,
      phone: clean(org.contactPhone),
      email: clean(org.contactEmail),
      payment: {
        yape: yape ? { number: yape, holder } : null,
        plin: plin ? { number: plin, holder } : null,
        bank: account
          ? {
              name: clean(org.bankName) ?? "Cuenta bancaria",
              account,
              cci: clean(org.bankCci),
              holder: [org.legalName ?? org.name, org.ruc ? `RUC ${org.ruc}` : null]
                .filter(Boolean)
                .join(" · "),
            }
          : null,
      },
    },
    course: {
      id: course.id,
      slug: course.slug,
      title: course.title,
      summary: course.summary,
      category: course.category,
      level: course.level,
      hours: course.hours,
      modality: course.modality,
      pricePen: coursePrice,
      passingScore: course.assessments[0]?.passingScore ?? null,
      liveCount: lessons.filter((l) => l.kind === "LIVE").length,
      lessonsCount: lessons.length,
      instructor: {
        name: course.instructor.name,
        initials: personInitials(course.instructor.name),
        about: clean(course.instructor.publicHeadline) ?? clean(course.instructor.institution),
      },
      modules: course.modules
        .filter((m) => m.lessons.length > 0)
        .map((m) => ({ id: m.id, title: m.title, lessons: m.lessons })),
    },
    groups,
    signers: org.signers.map((s) => ({ name: s.name, role: s.role })),
  };
}
