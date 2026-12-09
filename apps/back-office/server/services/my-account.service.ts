import "server-only";
import type { MeUser, MyProfileResponse } from "@avala/contracts";
import { deriveCertificateState } from "@/lib/certificate-code";
import { firstNameOf } from "@/lib/first-name";
import { db } from "@/server/db";
import { listPublicCourseCards, orgInitials } from "@/server/services/public-catalog.service";

/**
 * Datos de la cuenta con sesión para el sitio público (Fase 6): el menú de cuenta y «Mi perfil».
 * Solo lectura; los cambios de datos siguen en el aula (/aula/perfil, /cuenta/perfil-publico).
 */

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "AV";
}

function documentMasked(type: string | null, number: string | null): string | null {
  if (!number) return null;
  return `${type === "CE" ? "Carné" : "DNI"} •••• ${number.slice(-4)}`;
}

/** Resumen de la sesión para /api/v1/me. `null` si el usuario ya no existe. */
export async function getMe(userId: string): Promise<MeUser | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      emailVerified: true,
      documentType: true,
      documentNumber: true,
      memberships: { where: { role: { not: "STUDENT" } }, select: { id: true }, take: 1 },
      _count: { select: { enrollments: true } },
    },
  });
  if (!user) return null;
  return {
    firstName: firstNameOf(user.name, "Hola"),
    fullName: user.name,
    email: user.email,
    initials: initialsOf(user.name),
    isStudent: user.memberships.length === 0,
    emailVerified: user.emailVerified,
    documentMasked: documentMasked(user.documentType, user.documentNumber),
    enrollmentCount: user._count.enrollments,
  };
}

const SUGGESTIONS = 3;

/** Todo lo que muestra «Mi perfil»: cursos, certificados, datos y cursos sugeridos. */
export async function getMyProfile(
  userId: string,
  now = new Date(),
): Promise<MyProfileResponse | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      enrollments: {
        orderBy: { createdAt: "desc" },
        include: {
          certificate: true,
          group: { select: { name: true, startsAt: true, endsAt: true } },
          progress: { select: { lessonId: true } },
          course: {
            include: {
              organization: {
                select: { slug: true, name: true, initials: true, accentColor: true },
              },
              instructor: { select: { name: true, institution: true } },
              modules: { select: { lessons: { select: { id: true } } } },
            },
          },
        },
      },
    },
  });
  if (!user) return null;

  const orgOf = (e: (typeof user.enrollments)[number]) => {
    const org = e.course.organization;
    const name = org?.name || e.course.instructor.institution || e.course.instructor.name;
    return {
      slug: org?.slug ?? null,
      name,
      initials: orgInitials(name, org?.initials),
      color: org?.accentColor || "#2A2A28",
    };
  };

  const courses: MyProfileResponse["courses"] = user.enrollments.map((e) => {
    const lessonIds = new Set(e.course.modules.flatMap((m) => m.lessons.map((l) => l.id)));
    const done = e.progress.filter((p) => lessonIds.has(p.lessonId)).length;
    return {
      enrollmentId: e.id,
      status: e.status,
      receiptSent: Boolean(e.paymentSubmittedAt),
      observedReason: e.status === "OBSERVED" ? e.observedReason : null,
      reservedUntilIso: e.reservedUntil?.toISOString() ?? null,
      accessToken: e.status === "PENDING" || e.status === "OBSERVED" ? e.accessToken : null,
      course: { slug: e.course.slug, title: e.course.title, hours: e.course.hours },
      org: orgOf(e),
      group: e.group
        ? {
            name: e.group.name,
            startsAt: e.group.startsAt.toISOString(),
            endsAt: e.group.endsAt?.toISOString() ?? null,
          }
        : null,
      progress: { done, total: lessonIds.size },
      certificateCode: e.certificate?.code ?? null,
    };
  });

  const certificates: MyProfileResponse["certificates"] = user.enrollments
    .filter((e) => e.certificate)
    .map((e) => {
      const c = e.certificate!;
      const org = orgOf(e);
      const grade = c.grade != null ? Number(c.grade) : null;
      return {
        code: c.code,
        courseTitle: e.course.title,
        orgName: org.name,
        orgInitials: org.initials,
        orgColor: org.color,
        hours: c.hours > 0 ? c.hours : e.course.hours,
        grade: grade != null ? `${Number.isInteger(grade) ? grade : grade.toFixed(1)}/20` : null,
        issuedIso: c.issuedAt.toISOString(),
        expiresIso: c.expiresAt?.toISOString() ?? null,
        state: deriveCertificateState(c, now),
        shownOnProfile: c.shownOnProfile,
      };
    })
    .sort((a, b) => b.issuedIso.localeCompare(a.issuedIso));

  const taken = new Set(user.enrollments.map((e) => e.courseId));
  const suggestions = (await listPublicCourseCards())
    .filter((c) => !taken.has(c.id))
    .sort((a, b) => (a.nextStart ?? "9999").localeCompare(b.nextStart ?? "9999"))
    .slice(0, SUGGESTIONS);

  const docType = user.documentType === "CE" ? "CE" : user.documentNumber ? "DNI" : null;
  return {
    user: {
      fullName: user.name,
      firstName: firstNameOf(user.name, ""),
      initials: initialsOf(user.name),
      email: user.email,
      phone: user.phone,
      documentType: docType,
      documentMasked: documentMasked(user.documentType, user.documentNumber),
      dniVerified: Boolean(user.dniVerifiedAt),
      memberSinceIso: user.createdAt.toISOString(),
      publicSlug: user.publicSlug,
      publicEnabled: user.publicEnabled,
    },
    courses,
    certificates,
    suggestions,
  };
}
