import "server-only";
import { publicBaseUrl } from "@/server/certificate-qr";
import { db } from "@/server/db";
import { recordAudit } from "@/server/audit";
import { SessionContext, requireAuth } from "@/server/policies";
import { deriveCertificateState } from "@/lib/certificate-code";
import { formatShortDateEs } from "@/server/services/verification.service";
import type { PublicProfileSettingsDto } from "@/features/public-profile/types";
import { log } from "@/server/log";

export type { PublicProfileSettingsDto };

export interface PublicProfileCertificateItem {
  id: string;
  code: string;
  courseTitle: string;
  hours: number;
  grade: number | null;
  state: "VALID" | "EXPIRED";
  issuedAtFormatted: string;
  expiresAtFormatted: string | null;
}

export interface PublicProfileOrgGroup {
  organizationId: string;
  name: string;
  slug: string | null;
  accentColor: string;
  initials: string | null;
  logoUrl: string | null;
  certificates: PublicProfileCertificateItem[];
}

export interface PublicProfileDto {
  userId: string;
  slug: string;
  name: string;
  initials: string;
  headline: string | null;
  city: string | null;
  dniVerified: boolean;
  publicIndexable: boolean;
  stats: {
    validCertificatesCount: number;
    institutionsCount: number;
    certifiedHours: number;
  };
  groups: PublicProfileOrgGroup[];
  visibleCodes: string[];
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "AV"
  );
}

export function normalizeSlugInput(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/**
 * Purga opcional de caché en Cloudflare cuando el titular desactiva su perfil público (Ley 29733).
 */
export async function purgeCloudflareProfileCache(slug: string): Promise<void> {
  const zoneId = process.env.CLOUDFLARE_ZONE_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  const appOrigin = publicBaseUrl();

  if (!zoneId || !apiToken || !slug) return;

  try {
    await fetch(`https://api.cloudflare.com/client/v4/zones/${zoneId}/purge_cache`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        files: [`${appOrigin}/p/${slug}`],
      }),
    });
  } catch (err) {
    log.warn("perfil", "No se pudo purgar la caché de Cloudflare del perfil", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Lee el perfil público por slug.
 * Si el slug no existe o `publicEnabled` es false, retorna null (404 sin revelar existencia).
 */
export async function getPublicProfileBySlug(
  slug: string,
  now = new Date(),
): Promise<PublicProfileDto | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;

  const user = await db.user.findUnique({
    where: { publicSlug: cleanSlug },
    include: {
      enrollments: {
        include: {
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
          certificate: true,
        },
      },
    },
  });

  if (!user || !user.publicEnabled || !user.publicSlug) {
    return null;
  }

  const groupMap = new Map<string, PublicProfileOrgGroup>();
  const validOrgIds = new Set<string>();
  const visibleCodes: string[] = [];
  let validCertificatesCount = 0;
  let certifiedHours = 0;

  for (const enr of user.enrollments) {
    const cert = enr.certificate;
    if (!cert || !cert.shownOnProfile) continue;

    const derived = deriveCertificateState(cert, now);
    // Los certificados revocados nunca aparecen en el perfil público
    if (derived === "REVOKED") continue;

    const course = enr.course;
    const org = course.organization;
    const orgKey = org?.id ?? `inst:${enr.course.instructor.institution || "avala"}`;
    const orgName = org?.name || enr.course.instructor.institution || "Avala";

    const hours = cert.hours > 0 ? cert.hours : course.hours;
    const rawGrade =
      cert.grade !== null && cert.grade !== undefined
        ? Number(cert.grade)
        : (enr.submissions?.[0]?.score ?? null);

    if (derived === "VALID") {
      validCertificatesCount += 1;
      certifiedHours += hours;
      validOrgIds.add(orgKey);
    }

    visibleCodes.push(cert.code);

    const existing = groupMap.get(orgKey) ?? {
      organizationId: orgKey,
      name: orgName,
      slug: org?.slug ?? null,
      accentColor: org?.accentColor || "#2A2A28",
      initials: org?.initials ?? null,
      logoUrl: org?.logoUrl ?? null,
      certificates: [],
    };

    existing.certificates.push({
      id: cert.id,
      code: cert.code,
      courseTitle: course.title,
      hours,
      grade: user.publicShowGrades ? rawGrade : null,
      state: derived,
      issuedAtFormatted: formatShortDateEs(cert.issuedAt),
      expiresAtFormatted: cert.expiresAt ? formatShortDateEs(cert.expiresAt) : null,
    });

    groupMap.set(orgKey, existing);
  }

  // Ordenar dentro de cada grupo: vigentes primero, luego vencidos
  const groups = Array.from(groupMap.values()).map((group) => ({
    ...group,
    certificates: [...group.certificates].sort((a, b) => {
      if (a.state === b.state) return 0;
      return a.state === "VALID" ? -1 : 1;
    }),
  }));

  return {
    userId: user.id,
    slug: user.publicSlug,
    name: user.name,
    initials: getInitials(user.name),
    headline: user.publicHeadline || null,
    city: user.publicShowCity ? user.publicCity || null : null,
    dniVerified: Boolean(user.dniVerifiedAt),
    publicIndexable: user.publicIndexable,
    stats: {
      validCertificatesCount,
      institutionsCount: validOrgIds.size > 0 ? validOrgIds.size : groups.length,
      certifiedHours,
    },
    groups,
    visibleCodes,
  };
}

async function ensureUserHasSlug(userId: string, name: string): Promise<string> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { publicSlug: true },
  });
  if (user?.publicSlug) return user.publicSlug;

  const base = normalizeSlugInput(name) || "egresado";
  let candidate = base;
  let suffix = 1;
  while (await db.user.findUnique({ where: { publicSlug: candidate } })) {
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }

  await db.user.update({
    where: { id: userId },
    data: { publicSlug: candidate },
  });

  return candidate;
}

export async function getMyPublicProfileSettings(
  session: SessionContext | null | undefined,
  now = new Date(),
): Promise<PublicProfileSettingsDto> {
  const sessionUser = requireAuth(session);
  const slug = await ensureUserHasSlug(sessionUser.id, sessionUser.name ?? "egresado");

  const user = await db.user.findUnique({
    where: { id: sessionUser.id },
    include: {
      enrollments: {
        include: {
          course: {
            include: { organization: true, instructor: true },
          },
          certificate: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!user) {
    throw new Error("Usuario no encontrado");
  }

  let slugChangedRecently = false;
  let daysUntilNextSlugChange = 0;

  if (user.publicSlugUpdatedAt) {
    const diffMs = now.getTime() - user.publicSlugUpdatedAt.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    if (diffDays < 30) {
      slugChangedRecently = true;
      daysUntilNextSlugChange = Math.ceil(30 - diffDays);
    }
  }

  const certificates = user.enrollments
    .map((enr) => {
      const cert = enr.certificate;
      if (!cert) return null;
      const state = deriveCertificateState(cert, now);
      if (state === "REVOKED") return null;

      return {
        id: cert.id,
        code: cert.code,
        courseTitle: enr.course.title,
        organizationName:
          enr.course.organization?.name || enr.course.instructor.institution || "Avala",
        shownOnProfile: cert.shownOnProfile,
        isExpired: state === "EXPIRED",
      };
    })
    .filter(Boolean) as PublicProfileSettingsDto["certificates"];

  return {
    name: user.name,
    slug: user.publicSlug || slug,
    slugChangedRecently,
    daysUntilNextSlugChange,
    headline: user.publicHeadline ?? "",
    city: user.publicCity ?? "",
    publicEnabled: user.publicEnabled,
    publicConsentAt: user.publicConsentAt?.toISOString() ?? null,
    publicShowGrades: user.publicShowGrades,
    publicShowCity: user.publicShowCity,
    publicIndexable: user.publicIndexable,
    certificates,
  };
}

export async function updatePublicProfileVisibility(
  session: SessionContext | null | undefined,
  field: "publicEnabled" | "publicShowGrades" | "publicShowCity" | "publicIndexable",
  value: boolean,
) {
  const user = requireAuth(session);
  const current = await db.user.findUnique({
    where: { id: user.id },
    select: { publicSlug: true, publicConsentAt: true },
  });

  const data: Record<string, unknown> = { [field]: value };
  if (field === "publicEnabled" && value && !current?.publicConsentAt) {
    data.publicConsentAt = new Date();
  }

  const updated = await db.user.update({
    where: { id: user.id },
    data,
    select: {
      publicSlug: true,
      publicEnabled: true,
      publicShowGrades: true,
      publicShowCity: true,
      publicIndexable: true,
    },
  });

  if (field === "publicEnabled" && !value && updated.publicSlug) {
    await purgeCloudflareProfileCache(updated.publicSlug);
  }

  await recordAudit({
    actorId: user.id,
    action: "UPDATE_PUBLIC_PROFILE_VISIBILITY",
    target: { type: "User", id: user.id },
    metadata: { field, value },
  });

  return updated;
}

export async function updatePublicProfileDetails(
  session: SessionContext | null | undefined,
  input: { headline: string; city: string },
) {
  const user = requireAuth(session);
  const headline = input.headline.trim().slice(0, 80);
  const city = input.city.trim().slice(0, 40);

  return db.user.update({
    where: { id: user.id },
    data: {
      publicHeadline: headline || null,
      publicCity: city || null,
    },
    select: {
      publicSlug: true,
      publicHeadline: true,
      publicCity: true,
    },
  });
}

export async function checkPublicSlugAvailability(
  session: SessionContext | null | undefined,
  rawSlug: string,
): Promise<{ valid: boolean; available: boolean; normalized: string; reason?: string }> {
  const user = requireAuth(session);
  const normalized = normalizeSlugInput(rawSlug);

  if (normalized.length < 3) {
    return {
      valid: false,
      available: false,
      normalized,
      reason: "Debe tener al menos 3 caracteres (letras minúsculas, números o guiones).",
    };
  }

  const existing = await db.user.findUnique({
    where: { publicSlug: normalized },
    select: { id: true },
  });

  if (existing && existing.id !== user.id) {
    return {
      valid: true,
      available: false,
      normalized,
      reason: "Este enlace ya está en uso por otra persona.",
    };
  }

  return { valid: true, available: true, normalized };
}

export async function updatePublicProfileSlug(
  session: SessionContext | null | undefined,
  rawSlug: string,
  now = new Date(),
): Promise<{ slug: string }> {
  const user = requireAuth(session);
  const normalized = normalizeSlugInput(rawSlug);

  if (normalized.length < 3) {
    throw new Error("El enlace debe tener al menos 3 caracteres (letras, números o guiones).");
  }

  const current = await db.user.findUnique({
    where: { id: user.id },
    select: { publicSlug: true, publicSlugUpdatedAt: true },
  });

  if (current?.publicSlug === normalized) {
    return { slug: normalized };
  }

  if (current?.publicSlugUpdatedAt) {
    const diffDays =
      (now.getTime() - current.publicSlugUpdatedAt.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays < 30) {
      const remaining = Math.ceil(30 - diffDays);
      throw new Error(
        `Solo puedes cambiar tu enlace una vez cada 30 días (faltan ${remaining} días).`,
      );
    }
  }

  const existing = await db.user.findUnique({
    where: { publicSlug: normalized },
    select: { id: true },
  });

  if (existing && existing.id !== user.id) {
    throw new Error("Este enlace ya está en uso.");
  }

  const oldSlug = current?.publicSlug;
  await db.user.update({
    where: { id: user.id },
    data: {
      publicSlug: normalized,
      publicSlugUpdatedAt: now,
    },
  });

  if (oldSlug) {
    await purgeCloudflareProfileCache(oldSlug);
  }

  await recordAudit({
    actorId: user.id,
    action: "UPDATE_PUBLIC_PROFILE_SLUG",
    target: { type: "User", id: user.id },
    metadata: { from: oldSlug ?? null, to: normalized },
  });

  return { slug: normalized };
}

export async function toggleCertificateOnProfile(
  session: SessionContext | null | undefined,
  certificateId: string,
  shownOnProfile: boolean,
) {
  const user = requireAuth(session);

  const cert = await db.certificate.findUnique({
    where: { id: certificateId },
    include: {
      enrollment: {
        select: { userId: true },
      },
    },
  });

  if (!cert || cert.enrollment.userId !== user.id) {
    throw new Error("No tienes permiso para modificar este certificado.");
  }

  const updated = await db.certificate.update({
    where: { id: certificateId },
    data: { shownOnProfile },
    select: { id: true, shownOnProfile: true },
  });

  await recordAudit({
    actorId: user.id,
    action: "TOGGLE_CERTIFICATE_VISIBILITY",
    target: { type: "Certificate", id: cert.code },
    metadata: { shownOnProfile },
  });

  return updated;
}
