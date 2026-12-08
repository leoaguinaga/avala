import "server-only";
import { db } from "@/server/db";
import {
  deriveCertificateState,
  DerivedCertificateState,
  normalizeCertificateCode,
} from "@/lib/certificate-code";
import { maskDocumentNumber } from "@/server/services/certificate.service";
import type { CertificateView } from "@/components/avala/certificate/types";
import { certificateQrSvg, printedVerifyUrl, publicBaseUrl } from "@/server/certificate-qr";
import { longRange, shortDate } from "@/lib/dates-es";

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
  documentType: string;
  /** Objeto certificado listo para dibujar. */
  certificate: CertificateView;
  organization: {
    name: string;
    legalName: string;
    slug: string | null;
    ruc: string | null;
    accentColor: string;
    initials: string | null;
    logoUrl: string | null;
    contactEmail: string | null;
    city: string | null;
    tagline: string | null;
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

    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    return `${get("day")} ${get("month").replace(".", "")} ${get("year")} a las ${get("hour")}:${get("minute")}`;
  } catch {
    return formatShortDateEs(date);
  }
}

export async function getVerificationByCode(
  rawCode: string,
  now = new Date(),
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
          group: true,
          course: {
            include: {
              organization: { include: { signers: { orderBy: { order: "asc" } } } },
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

  const orgName = org?.name || holder.institution || course.instructor.institution || "Avala";
  const orgLegalName = org?.legalName || orgName;

  const genericRevokeMessage =
    "Revocado por la organización emisora. Consulta directamente con la institución para más detalle.";

  const revokeReason =
    state === "REVOKED"
      ? cert.showRevokeReason && cert.revocationReason
        ? cert.revocationReason
        : genericRevokeMessage
      : null;

  const initials =
    org?.initials ||
    orgName
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") ||
    "AV";
  const group = cert.enrollment.group;
  const courseDetail = group
    ? `dictado ${longRange(group.startsAt, group.endsAt ?? group.startsAt)}${
        (group.modality ?? course.modality)
          ? ` en modalidad ${(group.modality ?? course.modality).toLowerCase()}`
          : ""
      }.`
    : null;
  const signers = org?.signers?.length
    ? org.signers.map((s) => ({ name: s.name, role: s.role, signatureUrl: null }))
    : [{ name: course.instructor.name, role: "Docente del curso", signatureUrl: null }];

  const certificate: CertificateView = {
    code: cert.code,
    number: null,
    kind: "Certificado de aprobación",
    holderName: holder.name,
    courseTitle: course.title,
    courseDetail,
    hours,
    grade: visibleGrade != null ? `${formatGrade(visibleGrade)} / 20` : null,
    issued: shortDate(cert.issuedAt),
    place: cert.place ?? org?.city ?? null,
    verifyUrl: printedVerifyUrl(cert.code),
    org: {
      name: orgName,
      subtitle:
        [org?.tagline, org?.ruc ? `RUC ${org.ruc}` : null].filter(Boolean).join(" · ") || null,
      initials,
      color: org?.accentColor || "#2A2A28",
      logoUrl: org?.logoUrl ?? null,
      city: org?.city ? `${org.city}, Perú` : null,
    },
    signers,
    qrSvg: await certificateQrSvg(`${publicBaseUrl()}/v/${cert.code}`),
  };

  return {
    id: cert.id,
    code: cert.code,
    documentType: holder.documentType || "DNI",
    certificate,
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
    profileSlug: holder.publicEnabled && holder.publicSlug ? holder.publicSlug : null,
    organization: {
      name: orgName,
      legalName: orgLegalName,
      slug: org?.slug ?? null,
      ruc: org?.ruc ?? null,
      accentColor: org?.accentColor || "#2A2A28",
      initials: org?.initials ?? null,
      logoUrl: org?.logoUrl ?? null,
      contactEmail: org?.contactEmail ?? null,
      city: org?.city ?? null,
      tagline: org?.tagline ?? null,
    },
  };
}

function formatGrade(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");
}

export async function recordCertificateVerification(
  certificateId: string,
  headersList: { get(name: string): string | null },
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
