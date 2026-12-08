import "server-only";
import { db } from "@/server/db";
import { deriveCertificateState } from "@/lib/certificate-code";
import { shortDate } from "@/lib/dates-es";
import { certificateQrSvg, publicBaseUrl } from "@/server/certificate-qr";
import { orgInitials } from "@/server/services/public-catalog.service";

export interface ProfileCard {
  id: string;
  code: string;
  courseTitle: string;
  hours: number;
  grade: string | null;
  issued: string;
  until: string | null;
  expired: boolean;
  shown: boolean;
  org: {
    key: string;
    name: string;
    sub: string;
    initials: string;
    color: string;
    slug: string | null;
  };
  signLine: string;
  qrSvg: string;
}

export interface ProfilePageData {
  slug: string;
  name: string;
  initials: string;
  headline: string | null;
  city: string | null;
  dniVerified: boolean;
  indexable: boolean;
  publicEnabled: boolean;
  isOwner: boolean;
  cards: ProfileCard[]; // vigentes
  past: ProfileCard[]; // vencidos
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 2 ? parts[parts.length - 2][0] : (parts[1]?.[0] ?? ""))
  ).toUpperCase();
}

/**
 * Datos de /p/[usuario]. Devuelve null si no existe o si es privado y quien mira no es su dueño
 * (la página muestra el mismo mensaje en ambos casos para no revelar si la cuenta existe).
 */
export async function getProfilePageData(
  slug: string,
  viewerId: string | null,
  now = new Date(),
): Promise<ProfilePageData | null> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return null;
  const user = await db.user.findUnique({
    where: { publicSlug: clean },
    include: {
      enrollments: {
        include: {
          certificate: true,
          course: {
            include: {
              organization: { include: { signers: { orderBy: { order: "asc" }, take: 1 } } },
              instructor: true,
            },
          },
        },
      },
    },
  });
  if (!user || !user.publicSlug) return null;
  const isOwner = viewerId === user.id;
  if (!user.publicEnabled && !isOwner) return null;

  const all: ProfileCard[] = [];
  const byIssued = [...user.enrollments].sort(
    (a, b) => (b.certificate?.issuedAt.getTime() ?? 0) - (a.certificate?.issuedAt.getTime() ?? 0),
  );
  for (const e of byIssued) {
    const c = e.certificate;
    if (!c) continue;
    const state = deriveCertificateState(c, now);
    if (state === "REVOKED") continue;
    if (!c.shownOnProfile && !isOwner) continue;
    const org = e.course.organization;
    const name = org?.name || e.course.instructor.institution || e.course.instructor.name;
    const grade = c.grade != null && user.publicShowGrades ? Number(c.grade) : null;
    const signer = org?.signers[0];
    all.push({
      id: c.id,
      code: c.code,
      courseTitle: e.course.title,
      hours: c.hours > 0 ? c.hours : e.course.hours,
      grade: grade != null ? `${Number.isInteger(grade) ? grade : grade.toFixed(1)}/20` : null,
      issued: shortDate(c.issuedAt),
      until: c.expiresAt ? shortDate(c.expiresAt) : null,
      expired: state === "EXPIRED",
      shown: c.shownOnProfile,
      org: {
        key: org?.id ?? `i:${name}`,
        name,
        sub: org?.ruc ? `RUC ${org.ruc}` : org ? (org.city ?? "") : "Instructor independiente",
        initials: orgInitials(name, org?.initials),
        color: org?.accentColor || "#2A2A28",
        slug: org?.slug ?? null,
      },
      signLine: signer
        ? `${signer.name} · ${signer.role}`
        : `${e.course.instructor.name} · Docente`,
      qrSvg: await certificateQrSvg(`${publicBaseUrl()}/v/${c.code}`),
    });
  }
  return {
    slug: user.publicSlug,
    name: user.name,
    initials: initialsOf(user.name),
    headline: user.publicHeadline,
    city: user.publicShowCity ? user.publicCity : null,
    dniVerified: Boolean(user.dniVerifiedAt),
    indexable: user.publicIndexable && user.publicEnabled,
    publicEnabled: user.publicEnabled,
    isOwner,
    cards: all.filter((c) => !c.expired),
    past: all.filter((c) => c.expired),
  };
}
