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
import {
  generateSecureToken,
  INVITATION_DAYS,
  sendTeamInvitationEmail,
} from "@/server/services/access-email.service";

/**
 * Equipo de la organización (Figma 07 · P15 Equipo, P15i Invitar miembro). Lo ven OWNER y ADMIN.
 * - El administrador invita y quita docentes; solo el propietario gestiona administradores.
 * - Una invitación pendiente sale también en «Miembros» con el estado «Invitación enviada».
 */

export type TeamTab = "miembros" | "invitaciones";
export type TeamRole = "OWNER" | "ADMIN" | "INSTRUCTOR";

export const ROLE_LABEL: Record<TeamRole, string> = {
  OWNER: "Propietario",
  ADMIN: "Administrador",
  INSTRUCTOR: "Docente",
};

export interface TeamMemberRow {
  kind: "member";
  id: string;
  userId: string;
  name: string;
  email: string;
  role: TeamRole;
  courses: number;
  lastSeen: string | null;
  isSelf: boolean;
}

export interface TeamInviteRow {
  kind: "invite";
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  courses: number;
  courseTitle: string | null;
  sentAt: string;
  expiresAt: string;
  expired: boolean;
}

export interface TeamData {
  isOwner: boolean;
  members: (TeamMemberRow | TeamInviteRow)[];
  invites: TeamInviteRow[];
  summary: { managers: number; teachers: number };
  /** Cursos para «Asignar a un curso» (P15i). */
  courses: { id: string; title: string }[];
}

const TEAM_ROLES: TeamRole[] = ["OWNER", "ADMIN", "INSTRUCTOR"];
const ROLE_ORDER: Record<TeamRole, number> = { OWNER: 0, ADMIN: 1, INSTRUCTOR: 2 };

/** Cuántos miembros e invitaciones pendientes hay (pestañas y filas del skeleton). */
export async function getTeamCounts(access: OrgAccess) {
  const [members, invites] = await Promise.all([
    db.organizationMember.count({
      where: { organizationId: access.organizationId, role: { in: TEAM_ROLES } },
    }),
    db.invitation.count({
      where: { organizationId: access.organizationId, role: { in: TEAM_ROLES }, acceptedAt: null },
    }),
  ]);
  return { members, invites };
}

export async function getTeam(access: OrgAccess, now = new Date()): Promise<TeamData> {
  assertOrgAdmin(access, access.organizationId);
  const orgId = access.organizationId;
  const [members, invites, courses] = await Promise.all([
    db.organizationMember.findMany({
      where: { organizationId: orgId, role: { in: TEAM_ROLES } },
      select: {
        id: true,
        role: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            sessions: { orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
            coursesInstructed: { where: { organizationId: orgId }, select: { id: true } },
            groupsInstructed: {
              where: { course: { organizationId: orgId } },
              select: { courseId: true },
            },
          },
        },
      },
    }),
    db.invitation.findMany({
      where: { organizationId: orgId, role: { in: TEAM_ROLES }, acceptedAt: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        expiresAt: true,
        course: { select: { title: true } },
      },
    }),
    db.course.findMany({
      where: { organizationId: orgId, archivedAt: null },
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
  ]);

  const memberRows: TeamMemberRow[] = members
    .map((m) => ({
      kind: "member" as const,
      id: m.id,
      userId: m.user.id,
      name: m.user.name || m.user.email,
      email: m.user.email,
      role: m.role as TeamRole,
      courses: new Set([
        ...m.user.coursesInstructed.map((c) => c.id),
        ...m.user.groupsInstructed.map((g) => g.courseId),
      ]).size,
      lastSeen: m.user.sessions[0]?.updatedAt.toISOString() ?? null,
      isSelf: m.user.id === access.user.id,
    }))
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name, "es"));

  const inviteRows: TeamInviteRow[] = invites.map((i) => ({
    kind: "invite",
    id: i.id,
    name: i.name,
    email: i.email,
    role: i.role as TeamRole,
    courses: i.course ? 1 : 0,
    courseTitle: i.course?.title ?? null,
    sentAt: i.createdAt.toISOString(),
    expiresAt: i.expiresAt.toISOString(),
    expired: i.expiresAt.getTime() < now.getTime(),
  }));

  const managers = memberRows.filter((m) => m.role !== "INSTRUCTOR").length;
  return {
    isOwner: access.role === "OWNER",
    members: [...memberRows, ...inviteRows],
    invites: inviteRows,
    summary: { managers, teachers: memberRows.length - managers },
    courses,
  };
}

// -----------------------------------------------------------------------------
// Escrituras
// -----------------------------------------------------------------------------

export const inviteSchema = z.object({
  name: z.string().trim().min(3, "Escribe el nombre completo").max(120),
  email: z.string().trim().toLowerCase().email("Correo no válido").max(160),
  role: z.enum(["INSTRUCTOR", "ADMIN"]),
  courseId: z
    .string()
    .trim()
    .max(40)
    .transform((v) => (v === "" ? null : v)),
});

async function audit(
  access: OrgAccess,
  action: string,
  targetId: string,
  metadata: Record<string, unknown>,
) {
  await recordAudit({
    actorId: access.user.id,
    action,
    target: { type: "OrganizationMember", id: targetId },
    organizationId: access.organizationId,
    metadata,
  });
}

/** Administradores los gestiona solo el propietario. */
function assertCanManage(access: OrgAccess, role: string) {
  if (role === "OWNER") throw new AuthorizationError("Al propietario no se le cambia el rol", 403);
  if (role === "ADMIN") assertOrgOwner(access, access.organizationId);
  else assertOrgAdmin(access, access.organizationId);
}

/** P15i · Invitar miembro: crea (o renueva) la invitación y envía el correo. */
export async function inviteTeamMember(access: OrgAccess, input: unknown, now = new Date()) {
  const r = inviteSchema.safeParse(input);
  if (!r.success)
    throw new AuthorizationError(r.error.issues[0]?.message ?? "Datos no válidos", 400);
  const data = r.data;
  assertCanManage(access, data.role);
  const orgId = access.organizationId;

  const existing = await db.organizationMember.findFirst({
    where: { organizationId: orgId, user: { email: data.email }, role: { in: TEAM_ROLES } },
    select: { id: true },
  });
  if (existing) throw new AuthorizationError("Esa persona ya es parte del equipo", 409);

  if (data.courseId) {
    const course = await db.course.count({ where: { id: data.courseId, organizationId: orgId } });
    if (!course) throw new AuthorizationError("Curso no encontrado", 404);
  }

  const token = generateSecureToken();
  const expiresAt = new Date(now.getTime() + INVITATION_DAYS * 86_400_000);
  const pending = await db.invitation.findFirst({
    where: { organizationId: orgId, email: data.email, role: { in: TEAM_ROLES }, acceptedAt: null },
    select: { id: true },
  });
  const fields = { name: data.name, role: data.role, courseId: data.courseId, token, expiresAt };
  const invitation = pending
    ? await db.invitation.update({ where: { id: pending.id }, data: fields })
    : await db.invitation.create({ data: { ...fields, email: data.email, organizationId: orgId } });

  await audit(access, "INVITE_MEMBER", invitation.id, { email: data.email, role: data.role });
  const sent = await sendTeamInvitationEmail(invitation.id);
  return { sent };
}

async function findInvite(access: OrgAccess, invitationId: string) {
  const inv = await db.invitation.findFirst({
    where: {
      id: invitationId,
      organizationId: access.organizationId,
      role: { in: TEAM_ROLES },
      acceptedAt: null,
    },
    select: { id: true, role: true, email: true },
  });
  if (!inv) throw new AuthorizationError("Invitación no encontrada", 404);
  assertCanManage(access, inv.role);
  return inv;
}

/** Reenvía la invitación con un enlace nuevo (también si venció). */
export async function resendTeamInvitation(
  access: OrgAccess,
  invitationId: string,
  now = new Date(),
) {
  const inv = await findInvite(access, invitationId);
  await db.invitation.update({
    where: { id: inv.id },
    data: {
      token: generateSecureToken(),
      expiresAt: new Date(now.getTime() + INVITATION_DAYS * 86_400_000),
    },
  });
  await audit(access, "RESEND_INVITATION", inv.id, { email: inv.email });
  return { sent: await sendTeamInvitationEmail(inv.id) };
}

/** Cancela la invitación: el enlace deja de servir. */
export async function cancelTeamInvitation(access: OrgAccess, invitationId: string) {
  const inv = await findInvite(access, invitationId);
  await db.invitation.delete({ where: { id: inv.id } });
  await audit(access, "CANCEL_INVITATION", inv.id, { email: inv.email });
}

async function findMember(access: OrgAccess, memberId: string) {
  const m = await db.organizationMember.findFirst({
    where: { id: memberId, organizationId: access.organizationId, role: { in: TEAM_ROLES } },
    select: { id: true, role: true, userId: true },
  });
  if (!m) throw new AuthorizationError("Miembro no encontrado", 404);
  if (m.userId === access.user.id)
    throw new AuthorizationError("No puedes cambiar tu propio acceso", 400);
  return m;
}

/** Docente ↔ administrador. Solo el propietario (porque toca administradores). */
export async function changeTeamRole(access: OrgAccess, memberId: string, role: unknown) {
  const next = z.enum(["INSTRUCTOR", "ADMIN"]).parse(role);
  assertOrgOwner(access, access.organizationId);
  const m = await findMember(access, memberId);
  assertCanManage(access, m.role);
  await db.organizationMember.update({ where: { id: m.id }, data: { role: next } });
  await audit(access, "CHANGE_MEMBER_ROLE", m.id, { from: m.role, to: next });
}

/**
 * Quita a alguien del equipo: queda como alumno (conserva sus matrículas y certificados). Si es
 * docente responsable de un curso, primero hay que reasignarlo; sus grupos quedan sin docente.
 */
export async function removeTeamMember(access: OrgAccess, memberId: string) {
  const m = await findMember(access, memberId);
  assertCanManage(access, m.role);
  const owned = await db.course.count({
    where: { organizationId: access.organizationId, instructorId: m.userId },
  });
  if (owned > 0) {
    throw new AuthorizationError(
      `Es docente de ${owned === 1 ? "un curso" : `${owned} cursos`}: reasígnalos desde Cursos antes de quitarlo`,
      409,
    );
  }
  await db.$transaction([
    db.courseGroup.updateMany({
      where: { instructorId: m.userId, course: { organizationId: access.organizationId } },
      data: { instructorId: null },
    }),
    db.organizationMember.update({ where: { id: m.id }, data: { role: "STUDENT" } }),
  ]);
  await audit(access, "REMOVE_MEMBER", m.id, { role: m.role });
}
