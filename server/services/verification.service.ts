import "server-only";
import { db } from "@/server/db";
import {
  deriveCertificateState,
  DerivedCertificateState,
  normalizeCertificateCode,
} from "@/lib/certificate-code";
import { maskDocumentNumber } from "@/server/services/certificate.service";

export interface PublicVerificationDto {
  id: string;
  code: string;
  state: DerivedCertificateState;
  verifiedAtFormatted: string;
  holderName: string;
  holderFirstName: string;
  documentMasked: string;
  courseTitle: string;
  hours: number;
  grade: number | null;
  issuedAtFormatted: string;
  expiresAtFormatted: string | null;
  revokedAtFormatted: string | null;
  revokeReason: string | null;
  profileSlug: string | null;
  organization: {
    name: string;
    legalName: string;
    slug: string | null;
    ruc: string | null;
    accentColor: string;
    initials: string | null;
    logoUrl: string | null;
    contactEmail: string | null;
  };
}

const MONTHS_SHORT_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

export function formatShortDateEs(date: Date): string {
  const d = new Date(date);
  return `${d.getUTCDate()} ${MONTHS_SHORT_ES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatLimaDateTime(date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(date);

    const get = (type: string) =>
      parts.find((p) => p.type === type)?.value ?? "";
    return `${get("day")} ${get("month").replace(".", "")} ${get("year")} a las ${get("hour")}:${get("minute")}`;
  } catch {
    return formatShortDateEs(date);
  }
}

export async function getVerificationByCode(
  rawCode: string,
  now = new Date()
): Promise<PublicVerificationDto | null> {
  const normalized = normalizeCertificateCode(rawCode);
  const upperRaw = rawCode.trim().toUpperCase();

  if (!normalized && !upperRaw) return null;

  const cert = await db.certificate.findFirst({
    where: {
      OR: [
        ...(normalized ? [{ code: normalized }] : []),
        ...(upperRaw && upperRaw !== normalized ? [{ code: upperRaw }] : []),
      ],
    },
    include: {
      enrollment: {
        include: {
          user: true,
          course: {
            include: {
              organization: true,
              instructor: true,
            },
          },
          submissions: {
            where: { status: "APPROVED" },
            orderBy: { submittedAt: "desc" },
            take: 1,
          },
        },
      },
    },
  });

  if (!cert) return null;

  const state = deriveCertificateState(cert, now);
  const holder = cert.enrollment.user;
  const course = cert.enrollment.course;
  const org = course.organization;

  const rawGrade =
    cert.grade !== null && cert.grade !== undefined
      ? Number(cert.grade)
      : (cert.enrollment.submissions?.[0]?.score ?? null);

  const visibleGrade = holder.publicShowGrades ? rawGrade : null;
  const hours = cert.hours > 0 ? cert.hours : course.hours;

  const orgName =
    org?.name || holder.institution || course.instructor.institution || "Avala";
  const orgLegalName = org?.legalName || orgName;

  const genericRevokeMessage =
    "Revocado por la organización emisora. Consulta directamente con la institución para más detalle.";

  const revokeReason =
    state === "REVOKED"
      ? cert.showRevokeReason && cert.revocationReason
        ? cert.revocationReason
        : genericRevokeMessage
      : null;

  return {
    id: cert.id,
    code: cert.code,
    state,
    verifiedAtFormatted: formatLimaDateTime(now),
    holderName: holder.name,
    holderFirstName: holder.name.trim().split(/\s+/)[0] || holder.name,
    documentMasked: maskDocumentNumber(holder.documentNumber),
    courseTitle: course.title,
    hours,
    grade: visibleGrade,
    issuedAtFormatted: formatShortDateEs(cert.issuedAt),
    expiresAtFormatted: cert.expiresAt ? formatShortDateEs(cert.expiresAt) : null,
    revokedAtFormatted: cert.revokedAt ? formatShortDateEs(cert.revokedAt) : null,
    revokeReason,
    profileSlug:
      holder.publicEnabled && holder.publicSlug ? holder.publicSlug : null,
    organization: {
      name: orgName,
      legalName: orgLegalName,
      slug: org?.slug ?? null,
      ruc: org?.ruc ?? null,
      accentColor: org?.accentColor || "#2A2A28",
      initials: org?.initials ?? null,
      logoUrl: org?.logoUrl ?? null,
      contactEmail: org?.contactEmail ?? null,
    },
  };
}

export async function recordCertificateVerification(
  certificateId: string,
  headersList: { get(name: string): string | null }
): Promise<void> {
  try {
    const country = headersList.get("cf-ipcountry")?.slice(0, 8) || null;
    const referer = headersList.get("referer")?.slice(0, 255) || null;

    await db.certificateVerification.create({
      data: {
        certificateId,
        country,
        referer,
      },
    });
  } catch {
    // Nunca interrumpir la verificación pública si falla el registro analítico
  }
}
