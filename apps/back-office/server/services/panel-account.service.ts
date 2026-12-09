import "server-only";

import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import {
  AuthorizationError,
  isOrgAdmin,
  requireAuth,
  staffCourseScope,
  type OrgAccess,
  type OrgMemberRole,
  type SessionContext,
} from "@/server/policies";
import { orgInitials } from "@/lib/org-initials";
import { maskedDni } from "@/lib/panel-format";
import { requestAccountDeletion } from "@/server/services/student-aula.service";
import { isUploadKey } from "@/server/services/storage.service";

/**
 * Cuenta en el panel (Figma 07: PC0 menú del perfil, PC1–PC3 ventana General / Seguridad /
 * Obtener ayuda). Lo propio del panel: organizaciones con su rol, avisos por evento, 2FA
 * recomendada a quien confirma pagos o emite certificados, y la propietaria no puede eliminar su
 * cuenta sin transferir antes la organización.
 */

export const PANEL_NOTIFY_KEYS = ["grading", "questions", "live", "digest"] as const;
export type PanelNotifyKey = (typeof PANEL_NOTIFY_KEYS)[number];
export type PanelNotifyChannel = "email" | "whatsapp";
export type PanelNotify = Record<PanelNotifyKey, Record<PanelNotifyChannel, boolean>>;

export const DEFAULT_PANEL_NOTIFY: PanelNotify = {
  grading: { email: true, whatsapp: false },
  questions: { email: true, whatsapp: true },
  live: { email: true, whatsapp: true },
  digest: { email: true, whatsapp: false },
};

function readNotify(raw: Prisma.JsonValue | null): PanelNotify {
  const out = structuredClone(DEFAULT_PANEL_NOTIFY);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const key of PANEL_NOTIFY_KEYS) {
    const v = (raw as Record<string, unknown>)[key];
    if (!v || typeof v !== "object") continue;
    const ch = v as Record<string, unknown>;
    if (typeof ch.email === "boolean") out[key].email = ch.email;
    if (typeof ch.whatsapp === "boolean") out[key].whatsapp = ch.whatsapp;
  }
  return out;
}

const ROLE_LABEL: Record<OrgMemberRole, string> = {
  OWNER: "Propietario",
  ADMIN: "Administrador",
  INSTRUCTOR: "Docente",
  STUDENT: "Alumno",
};

export interface PanelAccountOrg {
  id: string;
  name: string;
  initials: string;
  accentColor: string;
  logoUrl: string | null;
  role: OrgMemberRole;
  roleLabel: string;
  /** «Docente · 2 cursos · 3 grupos» */
  detail: string;
  active: boolean;
}

export interface PanelAccountData {
  name: string;
  initials: string;
  email: string;
  emailVerified: boolean;
  phone: string | null;
  documentMasked: string | null;
  dniVerified: boolean;
  /** Rol en la organización activa. */
  roleLabel: string;
  activeOrgName: string;
  orgs: PanelAccountOrg[];
  notify: PanelNotify;
  /** Confirma pagos o emite certificados en la organización activa. */
  twoFactorRecommended: boolean;
  /** Organizaciones de las que es propietaria: bloquean eliminar la cuenta. */
  ownedOrgNames: string[];
}

function personInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter((w) => w && !w.endsWith(".")) // «Ing.», «Lic.», «Dr.» no cuentan
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export async function getPanelAccount(access: OrgAccess): Promise<PanelAccountData> {
  const userId = access.user.id;
  const [u, memberships] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        email: true,
        emailVerified: true,
        phone: true,
        documentType: true,
        documentNumber: true,
        dniVerifiedAt: true,
        panelNotify: true,
      },
    }),
    db.organizationMember.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: {
        role: true,
        organization: {
          select: { id: true, name: true, initials: true, accentColor: true, logoUrl: true },
        },
      },
    }),
  ]);
  if (!u) throw new AuthorizationError("Usuario no encontrado.", 404);

  const orgs = await Promise.all(
    memberships.map(async (m): Promise<PanelAccountOrg> => {
      const role = m.role as OrgMemberRole;
      const scopeAccess: OrgAccess = { user: access.user, organizationId: m.organization.id, role };
      let detail: string;
      if (role === "STUDENT") {
        const n = await db.enrollment.count({
          where: { userId, course: { organizationId: m.organization.id } },
        });
        detail = `${ROLE_LABEL[role]} · ${plural(n, "curso", "cursos")}`;
      } else {
        const courseWhere = { ...staffCourseScope(scopeAccess), archivedAt: null };
        const [courses, groups] = await Promise.all([
          db.course.count({ where: courseWhere }),
          db.courseGroup.count({
            where: isOrgAdmin(scopeAccess)
              ? { course: courseWhere }
              : {
                  course: courseWhere,
                  OR: [
                    { instructorId: userId },
                    { instructorId: null, course: { instructorId: userId } },
                  ],
                },
          }),
        ]);
        detail = `${ROLE_LABEL[role]} · ${plural(courses, "curso", "cursos")} · ${plural(groups, "grupo", "grupos")}`;
      }
      return {
        id: m.organization.id,
        name: m.organization.name,
        initials: orgInitials(m.organization.name, m.organization.initials),
        accentColor: m.organization.accentColor || "#2a2a28",
        logoUrl: m.organization.logoUrl,
        role,
        roleLabel: ROLE_LABEL[role],
        detail,
        active: m.organization.id === access.organizationId,
      };
    }),
  );

  return {
    name: u.name,
    initials: personInitials(u.name),
    email: u.email,
    emailVerified: u.emailVerified,
    phone: u.phone,
    documentMasked: u.documentNumber ? maskedDni(u.documentType, u.documentNumber) : null,
    dniVerified: !!u.dniVerifiedAt,
    roleLabel: ROLE_LABEL[access.role],
    activeOrgName: orgs.find((o) => o.active)?.name ?? "",
    orgs,
    notify: readNotify(u.panelNotify),
    twoFactorRecommended: isOrgAdmin(access),
    ownedOrgNames: orgs.filter((o) => o.role === "OWNER").map((o) => o.name),
  };
}

export async function updatePanelNotify(
  session: SessionContext | null | undefined,
  key: PanelNotifyKey,
  channel: PanelNotifyChannel,
  value: boolean,
) {
  const user = requireAuth(session);
  if (!PANEL_NOTIFY_KEYS.includes(key) || (channel !== "email" && channel !== "whatsapp")) {
    throw new AuthorizationError("Aviso no válido.", 400);
  }
  const u = await db.user.findUnique({
    where: { id: user.id },
    select: { panelNotify: true, phone: true },
  });
  if (channel === "whatsapp" && value && !u?.phone) {
    throw new AuthorizationError("Agrega tu celular para recibir avisos por WhatsApp.", 400);
  }
  const next = readNotify(u?.panelNotify ?? null);
  next[key][channel] = value;
  await db.user.update({ where: { id: user.id }, data: { panelNotify: next } });
}

/** Eliminar la cuenta desde el panel: la propietaria primero transfiere la organización. */
export async function requestPanelAccountDeletion(
  session: SessionContext | null | undefined,
  reason: string,
) {
  const user = requireAuth(session);
  const owned = await db.organizationMember.findFirst({
    where: { userId: user.id, role: "OWNER" },
    select: { organization: { select: { name: true } } },
  });
  if (owned) {
    throw new AuthorizationError(
      `Eres propietaria de ${owned.organization.name}. Transfiere la organización antes de eliminar tu cuenta.`,
      409,
    );
  }
  return requestAccountDeletion(session, reason);
}

/** «Reportar un problema de la plataforma»: va a Soporte de Avala (ticket sin organización). */
export async function reportPlatformProblem(
  session: SessionContext | null | undefined,
  input: { message: string; screenshotKey?: string | null },
) {
  const user = requireAuth(session);
  const message = input.message.trim();
  if (message.length < 10) {
    throw new AuthorizationError("Cuéntanos un poco más: qué pasó y qué esperabas.", 400);
  }
  // La captura está en el bucket privado: el ticket guarda su clave (support/{uuid}.{ext}).
  const screenshot = input.screenshotKey?.trim() || null;
  if (screenshot && !isUploadKey("support", screenshot)) {
    throw new AuthorizationError("La captura no es válida. Vuelve a adjuntarla.", 400);
  }
  const t = await db.ticket.create({
    data: {
      userId: user.id,
      organizationId: null,
      category: "OTHER",
      subject: "Problema de la plataforma (panel)",
      message: `${message.slice(0, 4000)}${screenshot ? `\n\nCaptura: ${screenshot}` : ""}`,
    },
    select: { id: true },
  });
  return { id: t.id };
}
