import "server-only";

import { z } from "zod";
import { db } from "@/server/db";
import { recordAudit } from "@/server/audit";
import {
  assertOrgAdmin,
  assertOrgOwner,
  AuthorizationError,
  type OrgAccess,
} from "@/server/policies";
import { peekNextReceiptNumber } from "@/server/services/payments.service";
import { isUploadKey, privateMediaUrl } from "@/server/services/storage.service";

/**
 * Configuración de la organización (plan 004 §4, Figma 07 · P9g General, P9 Marca, P9p Pagos,
 * P9c Certificados). Lee y guarda OWNER/ADMIN; transferir la organización es solo del propietario.
 */

export type SettingsTab = "general" | "marca" | "pagos" | "certificados";

/** Hasta 3 firmantes por certificado (P9c). */
export const MAX_SIGNERS = 3;
/** Vigencia con la que se emiten hoy los certificados (certificate-management.service). */
export const CERTIFICATE_YEARS = 2;

export interface OrgSigner {
  id: string;
  name: string;
  role: string;
  /** Clave del archivo de la firma (se guarda esta) y su URL para mostrarla. */
  signatureKey: string | null;
  signatureUrl: string | null;
  order: number;
}

export interface OrgSettings {
  isOwner: boolean;
  general: {
    name: string;
    legalName: string;
    ruc: string;
    foundedYear: string;
    tagline: string;
    city: string;
    address: string;
    contactEmail: string;
    contactPhone: string;
  };
  brand: { logoUrl: string | null; initials: string; accentColor: string; slug: string };
  payments: {
    yapeNumber: string;
    yapeHolder: string;
    plinNumber: string;
    plinHolder: string;
    bankName: string;
    bankAccount: string;
    bankCci: string;
    paymentsWhatsapp: string;
    nextReceipt: string;
  };
  signers: OrgSigner[];
  /** Miembros a quienes se puede transferir la organización (admins y docentes). */
  transferTo: { memberId: string; name: string; roleLabel: string }[];
}

const str = (v: string | null | undefined) => v ?? "";

export async function getOrgSettings(access: OrgAccess): Promise<OrgSettings> {
  assertOrgAdmin(access, access.organizationId);
  const [org, nextReceipt, members] = await Promise.all([
    db.organization.findUniqueOrThrow({
      where: { id: access.organizationId },
      include: { signers: { orderBy: { order: "asc" } } },
    }),
    peekNextReceiptNumber(access),
    access.role === "OWNER"
      ? db.organizationMember.findMany({
          where: {
            organizationId: access.organizationId,
            role: { in: ["ADMIN", "INSTRUCTOR"] },
          },
          select: { id: true, role: true, user: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
        })
      : [],
  ]);

  return {
    isOwner: access.role === "OWNER",
    general: {
      name: org.name,
      legalName: str(org.legalName),
      ruc: str(org.ruc),
      foundedYear: org.foundedYear ? String(org.foundedYear) : "",
      tagline: str(org.tagline),
      city: str(org.city),
      address: str(org.address),
      contactEmail: str(org.contactEmail),
      contactPhone: str(org.contactPhone),
    },
    brand: {
      logoUrl: org.logoUrl,
      initials: str(org.initials),
      accentColor: org.accentColor,
      slug: org.slug,
    },
    payments: {
      yapeNumber: str(org.yapeNumber),
      yapeHolder: str(org.yapeHolder),
      plinNumber: str(org.plinNumber),
      plinHolder: str(org.plinHolder),
      bankName: str(org.bankName),
      bankAccount: str(org.bankAccount),
      bankCci: str(org.bankCci),
      paymentsWhatsapp: str(org.paymentsWhatsapp),
      nextReceipt,
    },
    // La firma vale como firma: bucket privado, URL firmada solo para el admin de la org.
    signers: await Promise.all(
      org.signers.map(async (s) => ({
        id: s.id,
        name: s.name,
        role: s.role,
        signatureKey: s.signatureKey,
        signatureUrl: s.signatureKey ? await privateMediaUrl(s.signatureKey) : null,
        order: s.order,
      })),
    ),
    transferTo: members.map((m) => ({
      memberId: m.id,
      name: m.user.name,
      roleLabel: m.role === "ADMIN" ? "Administrador" : "Docente",
    })),
  };
}

// -----------------------------------------------------------------------------
// Validación
// -----------------------------------------------------------------------------

const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((v) => (v === "" ? null : v));

const phone = opt(20).refine((v) => v === null || /^[+\d\s-]{6,20}$/.test(v), "Teléfono no válido");

export const generalSchema = z.object({
  name: z.string().trim().min(2, "Escribe el nombre comercial").max(80),
  legalName: opt(120),
  ruc: opt(11).refine((v) => v === null || /^\d{11}$/.test(v), "El RUC tiene 11 dígitos"),
  foundedYear: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (/^\d{4}$/.test(v) && +v >= 1900 && +v <= new Date().getFullYear()),
      "Año no válido",
    )
    .transform((v) => (v === "" ? null : Number(v))),
  tagline: opt(90),
  city: opt(60),
  address: opt(160),
  contactEmail: opt(120).refine(
    (v) => v === null || z.string().email().safeParse(v).success,
    "Correo no válido",
  ),
  contactPhone: phone,
});

export const brandSchema = z.object({
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^(https?:\/\/|\/(?!\/))/.test(v), "Enlace del logo no válido")
    .transform((v) => (v === "" ? null : v)),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color no válido (formato #RRGGBB)")
    .transform((v) => v.toUpperCase()),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, "Solo letras, números y guiones (3 a 40)"),
});

export const paymentsSchema = z.object({
  yapeNumber: phone,
  yapeHolder: opt(80),
  plinNumber: phone,
  plinHolder: opt(80),
  bankName: opt(40),
  bankAccount: opt(40),
  bankCci: opt(30).refine((v) => v === null || /^[\d-]{20,24}$/.test(v), "El CCI tiene 20 dígitos"),
  paymentsWhatsapp: phone,
});

export const signerSchema = z.object({
  name: z.string().trim().min(3, "Escribe el nombre").max(80),
  role: z.string().trim().min(2, "Escribe el cargo").max(80),
  signatureKey: z
    .string()
    .trim()
    .refine((v) => v === "" || isUploadKey("signature", v), "Archivo de firma no válido")
    .transform((v) => (v === "" ? null : v)),
});

function parse<T extends z.ZodTypeAny>(schema: T, input: unknown): z.output<T> {
  const r = schema.safeParse(input);
  if (!r.success)
    throw new AuthorizationError(r.error.issues[0]?.message ?? "Datos no válidos", 400);
  return r.data;
}

async function audit(access: OrgAccess, action: string, metadata: Record<string, unknown>) {
  await recordAudit({
    actorId: access.user.id,
    action,
    target: { type: "Organization", id: access.organizationId },
    organizationId: access.organizationId,
    metadata,
  });
}

// -----------------------------------------------------------------------------
// Escrituras
// -----------------------------------------------------------------------------

export async function updateOrgGeneral(access: OrgAccess, input: unknown) {
  assertOrgAdmin(access, access.organizationId);
  const data = parse(generalSchema, input);
  await db.organization.update({ where: { id: access.organizationId }, data });
  await audit(access, "UPDATE_ORG_GENERAL", data);
}

/** ¿Está libre la dirección `slug.avala.pe`? La propia cuenta como libre. */
export async function isSlugAvailable(access: OrgAccess, slug: string): Promise<boolean> {
  assertOrgAdmin(access, access.organizationId);
  const parsed = brandSchema.shape.slug.safeParse(slug);
  if (!parsed.success) return false;
  const other = await db.organization.findUnique({
    where: { slug: parsed.data },
    select: { id: true },
  });
  return !other || other.id === access.organizationId;
}

export async function updateOrgBrand(access: OrgAccess, input: unknown) {
  assertOrgAdmin(access, access.organizationId);
  const data = parse(brandSchema, input);
  if (!(await isSlugAvailable(access, data.slug))) {
    throw new AuthorizationError("Esa dirección ya la usa otra organización", 409);
  }
  await db.organization.update({ where: { id: access.organizationId }, data });
  await audit(access, "UPDATE_ORG_BRAND", data);
}

export async function updateOrgPayments(access: OrgAccess, input: unknown) {
  assertOrgAdmin(access, access.organizationId);
  const data = parse(paymentsSchema, input);
  await db.organization.update({ where: { id: access.organizationId }, data });
  await audit(access, "UPDATE_ORG_PAYMENTS", data);
}

export async function saveSigner(access: OrgAccess, signerId: string | null, input: unknown) {
  assertOrgAdmin(access, access.organizationId);
  const { name, role, signatureKey } = parse(signerSchema, input);
  if (signerId) {
    const { count } = await db.orgSigner.updateMany({
      where: { id: signerId, organizationId: access.organizationId },
      data: { name, role, signatureKey },
    });
    if (count === 0) throw new AuthorizationError("Firmante no encontrado", 404);
  } else {
    const existing = await db.orgSigner.count({ where: { organizationId: access.organizationId } });
    if (existing >= MAX_SIGNERS) {
      throw new AuthorizationError(`Hasta ${MAX_SIGNERS} firmantes por organización`, 400);
    }
    await db.orgSigner.create({
      data: {
        organizationId: access.organizationId,
        name,
        role,
        signatureKey,
        order: existing,
      },
    });
  }
  await audit(access, signerId ? "UPDATE_SIGNER" : "ADD_SIGNER", { name, role });
}

export async function deleteSigner(access: OrgAccess, signerId: string) {
  assertOrgAdmin(access, access.organizationId);
  const { count } = await db.orgSigner.deleteMany({
    where: { id: signerId, organizationId: access.organizationId },
  });
  if (count === 0) throw new AuthorizationError("Firmante no encontrado", 404);
  await audit(access, "DELETE_SIGNER", { signerId });
}

/**
 * Transferir la organización (P9g, solo propietario): el miembro elegido pasa a propietario y quien
 * transfiere queda como administrador. En una transacción, para que nunca haya dos o ninguno.
 */
export async function transferOrganization(access: OrgAccess, memberId: string) {
  assertOrgOwner(access, access.organizationId);
  const target = await db.organizationMember.findFirst({
    where: { id: memberId, organizationId: access.organizationId },
    select: { id: true, userId: true, role: true },
  });
  if (!target || target.userId === access.user.id || target.role === "STUDENT") {
    throw new AuthorizationError("Elige a alguien del equipo", 400);
  }
  await db.$transaction([
    db.organizationMember.update({ where: { id: target.id }, data: { role: "OWNER" } }),
    db.organizationMember.updateMany({
      where: { organizationId: access.organizationId, userId: access.user.id },
      data: { role: "ADMIN" },
    }),
  ]);
  await audit(access, "TRANSFER_ORGANIZATION", { toUserId: target.userId });
}
