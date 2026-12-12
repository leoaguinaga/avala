import "server-only";
import { firstNameOf } from "@/lib/first-name";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/server/db";
import { recordAuditSafe } from "@/server/audit";
import { SessionContext, requireAuth } from "@/server/policies";
import { maskDocumentNumber } from "@/server/services/certificate.service";
import { maskEmail, validatePasswordRules } from "@/lib/password-rules";
import { orgInitials } from "@/lib/org-initials";
import { notifyPendingSignup } from "@/server/services/registration.service";
import { siteHref } from "@/lib/site-url";
import {
  generateSecureToken,
  INVITATION_DAYS,
  sendInvitationEmail,
  sendPasswordResetEmail,
} from "@/server/services/access-email.service";
import type { InvitationLookupState, OrgSelectorItem } from "@/features/access/types";

function getOrgRoleLabel(role: string): string {
  switch (role) {
    case "OWNER":
      return "Propietario";
    case "ADMIN":
      return "Administrador";
    case "INSTRUCTOR":
      return "Docente";
    default:
      return "Estudiante";
  }
}

export async function getInvitationByToken(
  token: string,
  now = new Date(),
): Promise<InvitationLookupState> {
  const clean = token.trim();
  if (!clean) return { status: "NOT_FOUND" };

  const invitation = await db.invitation.findUnique({
    where: { token: clean },
    include: {
      organization: true,
    },
  });

  if (!invitation) return { status: "NOT_FOUND" };

  if (invitation.acceptedAt) {
    return {
      status: "ACCEPTED",
      organizationName: invitation.organization.name,
    };
  }

  const orgDto = {
    name: invitation.organization.name,
    accentColor: invitation.organization.accentColor || "#2A2A28",
    initials: invitation.organization.initials,
  };

  if (invitation.expiresAt.getTime() < now.getTime()) {
    return {
      status: "EXPIRED",
      token: invitation.token,
      emailMasked: maskEmail(invitation.email),
      organization: orgDto,
    };
  }

  const firstName = firstNameOf(invitation.name, invitation.name);

  return {
    status: "VALID",
    token: invitation.token,
    name: invitation.name,
    firstName,
    email: invitation.email,
    dniMasked: maskDocumentNumber(invitation.documentNumber),
    rawDniForValidation: invitation.documentNumber,
    organization: orgDto,
  };
}

export async function acceptInvitationToken(
  input: { token: string; password: string },
  now = new Date(),
): Promise<{ email: string; organizationId: string }> {
  const invitation = await db.invitation.findUnique({
    where: { token: input.token.trim() },
  });

  if (!invitation) {
    throw new Error("Invitación no encontrada.");
  }

  if (invitation.acceptedAt) {
    throw new Error("Esta invitación ya fue utilizada. Inicia sesión con tu correo.");
  }

  if (invitation.expiresAt.getTime() < now.getTime()) {
    throw new Error("Este enlace de invitación venció. Solicita uno nuevo.");
  }

  const rules = validatePasswordRules(input.password, {
    email: invitation.email,
    dni: invitation.documentNumber,
  });
  if (!rules.allValid) {
    throw new Error(
      "La contraseña debe tener al menos 8 caracteres, incluir un número y no contener tu DNI ni correo.",
    );
  }

  const cleanEmail = invitation.email.toLowerCase().trim();
  const hashed = await hashPassword(input.password);

  let user = await db.user.findUnique({ where: { email: cleanEmail } });

  if (!user) {
    user = await db.user.create({
      data: {
        email: cleanEmail,
        name: invitation.name,
        emailVerified: true,
        documentType: invitation.documentNumber ? "DNI" : null,
        documentNumber: invitation.documentNumber,
        defaultOrganizationId: invitation.organizationId,
      },
    });
  } else {
    user = await db.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        ...(invitation.documentNumber && !user.documentNumber
          ? {
              documentType: "DNI",
              documentNumber: invitation.documentNumber,
            }
          : {}),
      },
    });
  }

  // Crear o actualizar credencial Better Auth
  const existingAccount = await db.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
  });

  if (existingAccount) {
    await db.account.update({
      where: { id: existingAccount.id },
      data: { password: hashed },
    });
  } else {
    await db.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: hashed,
      },
    });
  }

  // Asegurar membresía en la organización
  const membership = await db.organizationMember.upsert({
    where: {
      organizationId_userId: {
        organizationId: invitation.organizationId,
        userId: user.id,
      },
    },
    create: {
      organizationId: invitation.organizationId,
      userId: user.id,
      role: invitation.role,
    },
    // Invitación al equipo (P15i): quien ya era alumno pasa al rol invitado; nunca se toca al dueño.
    update: invitation.role === "STUDENT" ? {} : { role: invitation.role },
  });

  // Docente invitado a un curso (P15i «Asignar a un curso»): queda como su docente.
  if (invitation.courseId && invitation.role === "INSTRUCTOR") {
    await db.course.updateMany({
      where: { id: invitation.courseId, organizationId: invitation.organizationId },
      data: { instructorId: user.id },
    });
  }

  // Si la invitación venía asociada a un curso y es estudiante, asegurar matrícula ACTIVE si no existe
  if (invitation.courseId && invitation.role === "STUDENT") {
    await db.enrollment.upsert({
      where: {
        userId_courseId: {
          userId: user.id,
          courseId: invitation.courseId,
        },
      },
      create: {
        userId: user.id,
        courseId: invitation.courseId,
        // P6: el grupo elegido al importar o invitar.
        groupId: invitation.groupId ?? null,
        status: "ACTIVE",
        activatedAt: now,
      },
      update: {},
    });
  }

  await db.invitation.update({
    where: { id: invitation.id },
    data: { acceptedAt: now },
  });

  await recordAuditSafe({
    actorId: user.id,
    action: "ACCEPT_INVITATION",
    target: { type: "OrganizationMember", id: membership?.id ?? user.id },
    organizationId: invitation.organizationId,
    metadata: {
      invitationId: invitation.id,
      role: invitation.role,
      courseId: invitation.courseId,
    },
  });

  return { email: cleanEmail, organizationId: invitation.organizationId };
}

export async function resendExpiredInvitation(
  token: string,
  now = new Date(),
): Promise<{ emailMasked: string; newToken: string }> {
  const invitation = await db.invitation.findUnique({
    where: { token: token.trim() },
  });

  if (!invitation) {
    throw new Error("Invitación no encontrada.");
  }
  if (invitation.acceptedAt) {
    throw new Error("Esta invitación ya fue aceptada.");
  }

  const newToken = generateSecureToken();
  const nextExpiry = new Date(now.getTime() + INVITATION_DAYS * 24 * 60 * 60 * 1000);

  await db.invitation.update({
    where: { id: invitation.id },
    data: {
      token: newToken,
      expiresAt: nextExpiry,
    },
  });

  await sendInvitationEmail(invitation.id);
  return {
    emailMasked: maskEmail(invitation.email),
    newToken,
  };
}

/**
 * Crea un token de recuperación válido por 30 minutos si el correo existe.
 * Siempre retorna éxito genérico para no revelar si el correo está registrado.
 */
export async function requestPasswordReset(
  rawEmail: string,
  now = new Date(),
): Promise<{ ok: true }> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return { ok: true };

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (user) {
    const token = generateSecureToken();
    // El enlace vence en 30 minutos (texto aprobado en docs/propuestas/ingresar.html).
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
    await db.passwordResetToken.create({
      data: {
        token,
        userId: user.id,
        expiresAt,
      },
    });
    // Sin RESEND_API_KEY, en desarrollo el correo (con el enlace) se imprime en la consola.
    await sendPasswordResetEmail(email, token, 30);
  } else {
    // Sin cuenta, pero quizá con un registro sin confirmar: le explicamos cómo terminarlo.
    await notifyPendingSignup(email);
  }

  return { ok: true };
}

export async function getPasswordResetTokenStatus(
  token: string,
  now = new Date(),
): Promise<{ valid: boolean; email?: string; dni?: string | null }> {
  const record = await db.passwordResetToken.findUnique({
    where: { token: token.trim() },
    include: { user: { select: { email: true, documentNumber: true } } },
  });

  if (!record || record.usedAt || record.expiresAt.getTime() < now.getTime()) {
    return { valid: false };
  }

  return {
    valid: true,
    email: record.user.email,
    dni: record.user.documentNumber,
  };
}

export async function resetPasswordWithToken(
  input: { token: string; password: string },
  now = new Date(),
): Promise<void> {
  const record = await db.passwordResetToken.findUnique({
    where: { token: input.token.trim() },
    include: { user: true },
  });

  if (!record || record.usedAt || record.expiresAt.getTime() < now.getTime()) {
    throw new Error("Este enlace de recuperación venció o ya fue usado. Solicita uno nuevo.");
  }

  const rules = validatePasswordRules(input.password, {
    email: record.user.email,
    dni: record.user.documentNumber,
  });
  if (!rules.allValid) {
    throw new Error(
      "La contraseña debe tener al menos 8 caracteres, incluir un número y no contener tu DNI ni correo.",
    );
  }

  const hashed = await hashPassword(input.password);
  const account = await db.account.findFirst({
    where: { userId: record.userId, providerId: "credential" },
  });

  if (account) {
    await db.account.update({
      where: { id: account.id },
      data: { password: hashed },
    });
  } else {
    await db.account.create({
      data: {
        userId: record.userId,
        accountId: record.userId,
        providerId: "credential",
        password: hashed,
      },
    });
  }

  await db.passwordResetToken.update({
    where: { id: record.id },
    data: { usedAt: now },
  });
  // Abrir el enlace del correo prueba que el correo es suyo.
  await db.user.update({ where: { id: record.userId }, data: { emailVerified: true } });

  // «Al guardar, cerramos tu sesión en los demás dispositivos.»
  await db.session.deleteMany({ where: { userId: record.userId } });

  await recordAuditSafe({
    actorId: record.userId,
    action: "RESET_PASSWORD",
    target: { type: "User", id: record.userId },
  });
}

export async function getUserOrganizationsForSelector(
  session: SessionContext | null | undefined,
): Promise<{
  firstName: string;
  defaultOrganizationId: string | null;
  organizations: OrgSelectorItem[];
  /** Matrículas en cualquier estado (alumno sin cursos → va directo a su perfil). */
  enrollmentCount: number;
}> {
  const sessionUser = requireAuth(session);
  const firstName = firstNameOf(sessionUser.name, "Usuario");

  const user = await db.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      defaultOrganizationId: true,
      memberships: {
        include: {
          organization: true,
        },
        orderBy: { createdAt: "asc" },
      },
      enrollments: {
        include: {
          course: { select: { organizationId: true } },
          certificate: { select: { status: true, revokedAt: true, expiresAt: true } },
        },
      },
    },
  });

  if (!user) {
    return { firstName, defaultOrganizationId: null, organizations: [], enrollmentCount: 0 };
  }

  const now = new Date();
  const organizations: OrgSelectorItem[] = user.memberships.map((m) => {
    const orgId = m.organization.id;
    const orgEnrollments = user.enrollments.filter((e) => e.course.organizationId === orgId);
    const activeCourses = orgEnrollments.filter((e) => e.status === "ACTIVE").length;
    const pendingPayments = orgEnrollments.filter(
      (e) => e.status === "PENDING" || e.status === "OBSERVED",
    ).length;
    const validCertificates = orgEnrollments.filter((e) => {
      const c = e.certificate;
      if (!c || c.revokedAt || c.status === "REVOKED") return false;
      if (c.expiresAt && c.expiresAt < now) return false;
      return true;
    }).length;

    const parts = [getOrgRoleLabel(m.role)];
    if (activeCourses > 0) {
      parts.push(activeCourses === 1 ? "1 curso en curso" : `${activeCourses} cursos en curso`);
    }
    if (pendingPayments > 0) {
      parts.push(
        pendingPayments === 1 ? "1 pago en revisión" : `${pendingPayments} pagos en revisión`,
      );
    }
    if (validCertificates > 0) {
      parts.push(
        validCertificates === 1
          ? "1 certificado vigente"
          : `${validCertificates} certificados vigentes`,
      );
    }

    return {
      organizationId: orgId,
      slug: m.organization.slug,
      name: m.organization.name,
      initials: orgInitials(m.organization.name, m.organization.initials),
      accentColor: m.organization.accentColor || "#2A2A28",
      roleLabel: getOrgRoleLabel(m.role),
      isStaff: m.role !== "STUDENT",
      summaryLine: parts.join(" · "),
    };
  });

  return {
    firstName,
    defaultOrganizationId: user.defaultOrganizationId,
    organizations,
    enrollmentCount: user.enrollments.length,
  };
}

/** Opción «Mi perfil» del selector de espacios del alumno (vive en el sitio público). */
export function profileSpace(href: string): OrgSelectorItem {
  return {
    organizationId: "perfil",
    slug: "perfil",
    name: "Mi perfil",
    initials: "",
    accentColor: "#2A2A28",
    roleLabel: "Estudiante",
    isStaff: false,
    summaryLine: "Tus cursos, certificados y datos",
    href,
  };
}

export async function verifyUserMembershipAndSelectOrg(
  session: SessionContext | null | undefined,
  organizationId: string,
  rememberAsDefault: boolean,
): Promise<string> {
  const user = requireAuth(session);

  const membership = await db.organizationMember.findUnique({
    where: {
      organizationId_userId: {
        organizationId,
        userId: user.id,
      },
    },
  });

  if (!membership) {
    throw new Error("No perteneces a la organización seleccionada.");
  }

  if (rememberAsDefault) {
    await db.user.update({
      where: { id: user.id },
      data: { defaultOrganizationId: organizationId },
    });
  }

  return membership.organizationId;
}

/** Alumno (sin rol en el panel de ninguna organización). Solo él tiene sesión en el sitio público. */
export const isStudentOnly = (orgs: OrgSelectorItem[]) => !orgs.some((o) => o.isStaff);

/**
 * Espacios entre los que elige quien acaba de ingresar. El alumno ve sus aulas y «Mi perfil» (sitio
 * público); el docente o la organización, sus paneles y aulas como siempre.
 */
export function spacesFor(data: { organizations: OrgSelectorItem[] }): OrgSelectorItem[] {
  if (!isStudentOnly(data.organizations)) return data.organizations;
  return [...data.organizations, profileSpace(siteHref("/mi-perfil"))];
}
