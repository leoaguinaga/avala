import "server-only";

/**
 * Políticas de autorización (plan 004 §1). Funciones puras: no tocan la base de datos.
 *
 * El permiso sale del rol del usuario en la organización (`OrganizationMember.role`), no de la
 * cuenta. Quien carga la membresía es `server/org-access.ts`; aquí solo se decide.
 *
 * - OWNER / ADMIN → panel de organización: todo dentro de su organización.
 * - INSTRUCTOR    → panel docente: solo sus cursos (`Course.instructorId`) y sus grupos
 *                   (`CourseGroup.instructorId`). El docente de grupo enseña y califica su grupo,
 *                   pero no edita el contenido del curso. No confirma pagos ni emite certificados.
 * - STUDENT       → aula del alumno.
 */

export class AuthorizationError extends Error {
  public readonly statusCode: number;

  constructor(message = "No autorizado para realizar esta acción", statusCode = 403) {
    super(message);
    this.name = "AuthorizationError";
    this.statusCode = statusCode;
  }
}

export type OrgMemberRole = "OWNER" | "ADMIN" | "INSTRUCTOR" | "STUDENT";

export const ORG_ADMIN_ROLES: OrgMemberRole[] = ["OWNER", "ADMIN"];
export const ORG_STAFF_ROLES: OrgMemberRole[] = ["OWNER", "ADMIN", "INSTRUCTOR"];

export interface SessionUser {
  id: string;
  email: string;
  name?: string | null;
}

export interface SessionContext {
  user: SessionUser;
}

/** El usuario dentro de una organización concreta, con su rol en ella. */
export interface OrgAccess {
  user: SessionUser;
  organizationId: string;
  role: OrgMemberRole;
}

/** Qué panel le toca a un rol de organización. */
export type PanelKind = "organization" | "teacher" | "student";

export function panelKindFor(role: OrgMemberRole): PanelKind {
  if (role === "OWNER" || role === "ADMIN") return "organization";
  if (role === "INSTRUCTOR") return "teacher";
  return "student";
}

export const isOrgAdmin = (access: OrgAccess | null | undefined): boolean =>
  !!access && ORG_ADMIN_ROLES.includes(access.role);

export const isOrgStaff = (access: OrgAccess | null | undefined): boolean =>
  !!access && ORG_STAFF_ROLES.includes(access.role);

/**
 * Valida que el miembro tenga uno de los roles permitidos en su organización.
 */
export function assertOrgRole(
  membership: { role: string } | null | undefined,
  allowedRoles: OrgMemberRole[],
): void {
  if (!membership || !allowedRoles.includes(membership.role as OrgMemberRole)) {
    throw new AuthorizationError("No tienes permisos suficientes dentro de esta organización", 403);
  }
}

/**
 * Valida que exista una sesión activa.
 */
export function requireAuth(session: SessionContext | null | undefined): SessionUser {
  if (!session || !session.user) {
    throw new AuthorizationError("Debes iniciar sesión para continuar", 401);
  }
  return session.user;
}

/** El recurso tiene que ser de la organización en la que se actúa. */
function assertSameOrg(access: OrgAccess, organizationId: string | null | undefined): void {
  if (!organizationId || access.organizationId !== organizationId) {
    throw new AuthorizationError("Este recurso pertenece a otra organización", 403);
  }
}

/**
 * Solo la organización (OWNER/ADMIN): confirmar pagos, emitir y revocar certificados, alumnos,
 * configuración y equipo. Si se pasa `organizationId`, el recurso tiene que ser de esa organización.
 */
export function assertOrgAdmin(access: OrgAccess, organizationId?: string | null): SessionUser {
  if (organizationId !== undefined) assertSameOrg(access, organizationId);
  if (!isOrgAdmin(access)) {
    throw new AuthorizationError("Solo la organización puede realizar esta acción", 403);
  }
  return access.user;
}

/** Solo el propietario: transferir o eliminar la organización y gestionar administradores. */
export function assertOrgOwner(access: OrgAccess, organizationId?: string | null): SessionUser {
  if (organizationId !== undefined) assertSameOrg(access, organizationId);
  if (access.role !== "OWNER") {
    throw new AuthorizationError("Solo el propietario de la organización puede hacerlo", 403);
  }
  return access.user;
}

/**
 * Editar el contenido de un curso (información, bloques, enlaces, evaluaciones): la organización o el
 * docente dueño del contenido (`Course.instructorId`). El docente de grupo no edita.
 */
export function assertCanEditCourse(
  access: OrgAccess,
  course: { organizationId: string | null; instructorId: string },
): SessionUser {
  assertSameOrg(access, course.organizationId);
  if (isOrgAdmin(access)) return access.user;
  if (access.role === "INSTRUCTOR" && course.instructorId === access.user.id) return access.user;
  throw new AuthorizationError("Solo el docente dueño del contenido puede editar este curso", 403);
}

/**
 * Enseñar un grupo (clases en vivo, calificar, ver sus alumnos): la organización, el docente del
 * grupo o, si el grupo no tiene docente propio, el docente dueño del curso. Las matrículas antiguas
 * sin grupo (`group = null`) quedan con el dueño del curso.
 */
export function assertCanTeachGroup(
  access: OrgAccess,
  group: {
    instructorId: string | null;
    course: { organizationId: string | null; instructorId: string };
  },
): SessionUser {
  assertSameOrg(access, group.course.organizationId);
  if (isOrgAdmin(access)) return access.user;
  if (access.role === "INSTRUCTOR") {
    const teacherId = group.instructorId ?? group.course.instructorId;
    if (teacherId === access.user.id) return access.user;
  }
  throw new AuthorizationError("Solo el docente de este grupo puede hacerlo", 403);
}

/**
 * Filtro de cursos que ve alguien del equipo: la organización, todos los de la organización; el
 * docente, los que son suyos o donde enseña algún grupo.
 */
export function staffCourseScope(access: OrgAccess) {
  if (isOrgAdmin(access)) return { organizationId: access.organizationId };
  return {
    organizationId: access.organizationId,
    OR: [{ instructorId: access.user.id }, { groups: { some: { instructorId: access.user.id } } }],
  };
}

/**
 * Filtro de matrículas que ve alguien del equipo. El docente ve las de sus grupos y, en sus cursos,
 * las de grupos sin docente propio o sin grupo.
 */
export function staffEnrollmentScope(access: OrgAccess) {
  if (isOrgAdmin(access)) return { course: { organizationId: access.organizationId } };
  const me = access.user.id;
  return {
    course: { organizationId: access.organizationId },
    OR: [
      { group: { instructorId: me } },
      { course: { instructorId: me }, OR: [{ groupId: null }, { group: { instructorId: null } }] },
    ],
  };
}

/**
 * Valida que el usuario autenticado sea el dueño de la matrícula especificada.
 */
export function assertOwnsEnrollment(
  session: SessionContext | null | undefined,
  enrollmentUserId: string,
): SessionUser {
  const user = requireAuth(session);
  if (user.id !== enrollmentUserId) {
    throw new AuthorizationError("No tienes permiso para acceder a esta matrícula", 403);
  }
  return user;
}

/**
 * Valida si el estudiante puede entregar una tarea en una matrícula activa.
 */
export function assertCanSubmitAssessment(
  session: SessionContext | null | undefined,
  enrollment: { userId: string; status: string },
): SessionUser {
  const user = assertOwnsEnrollment(session, enrollment.userId);
  if (enrollment.status !== "ACTIVE") {
    throw new AuthorizationError(
      "Solo se pueden entregar tareas en cursos con matrícula activa",
      403,
    );
  }
  return user;
}
