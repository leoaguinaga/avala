import { describe, it, expect } from "vitest";
import {
  requireAuth,
  assertOwnsEnrollment,
  assertCanSubmitAssessment,
  assertCanEditCourse,
  assertCanTeachGroup,
  assertOrgAdmin,
  assertOrgOwner,
  panelKindFor,
  staffCourseScope,
  staffEnrollmentScope,
  AuthorizationError,
  type OrgAccess,
} from "../server/policies";

const ORG = "org-altura";
const OTHER_ORG = "org-icn";

const access = (id: string, role: OrgAccess["role"], organizationId = ORG): OrgAccess => ({
  user: { id, email: `${id}@avala.pe` },
  organizationId,
  role,
});

const owner = access("owner-1", "OWNER");
const admin = access("admin-1", "ADMIN");
const teacher = access("teacher-1", "INSTRUCTOR");
const groupTeacher = access("teacher-2", "INSTRUCTOR");
const student = access("student-1", "STUDENT");

const course = { organizationId: ORG, instructorId: "teacher-1" };

function expectForbidden(fn: () => unknown, message?: RegExp) {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(AuthorizationError);
    expect((err as AuthorizationError).statusCode).toBe(403);
    if (message) expect((err as Error).message).toMatch(message);
    return;
  }
  throw new Error("Se esperaba AuthorizationError 403");
}

describe("Políticas por rol en la organización (plan 004 §1)", () => {
  const studentSession = { user: { id: "student-1", email: "student@avala.pe" } };

  it("requireAuth lanza 401 si no hay sesión activa", () => {
    expect(() => requireAuth(null)).toThrowError(/Debes iniciar sesión/);
    try {
      requireAuth(undefined);
    } catch (err) {
      expect((err as AuthorizationError).statusCode).toBe(401);
    }
  });

  it("panelKindFor: OWNER/ADMIN → organización, INSTRUCTOR → docente, STUDENT → alumno", () => {
    expect(panelKindFor("OWNER")).toBe("organization");
    expect(panelKindFor("ADMIN")).toBe("organization");
    expect(panelKindFor("INSTRUCTOR")).toBe("teacher");
    expect(panelKindFor("STUDENT")).toBe("student");
  });

  describe("editar contenido del curso", () => {
    it("lo permite al docente dueño del contenido y a la organización", () => {
      expect(assertCanEditCourse(teacher, course)).toEqual(teacher.user);
      expect(assertCanEditCourse(admin, course)).toEqual(admin.user);
      expect(assertCanEditCourse(owner, course)).toEqual(owner.user);
    });

    it("no lo permite a un docente de grupo ni a un alumno", () => {
      expectForbidden(() => assertCanEditCourse(groupTeacher, course), /dueño del contenido/);
      expectForbidden(() => assertCanEditCourse(student, course));
    });

    it("no permite tocar cursos de otra organización, ni siendo admin allá", () => {
      expectForbidden(
        () => assertCanEditCourse(access("admin-1", "ADMIN", OTHER_ORG), course),
        /otra organización/,
      );
    });
  });

  describe("enseñar un grupo (calificar, clases en vivo)", () => {
    const group = { instructorId: "teacher-2", course };

    it("lo permite al docente del grupo y a la organización", () => {
      expect(assertCanTeachGroup(groupTeacher, group)).toEqual(groupTeacher.user);
      expect(assertCanTeachGroup(admin, group)).toEqual(admin.user);
    });

    it("si el grupo tiene docente propio, el dueño del contenido no lo califica", () => {
      expectForbidden(() => assertCanTeachGroup(teacher, group));
    });

    it("sin docente de grupo (o sin grupo), enseña el dueño del contenido", () => {
      expect(assertCanTeachGroup(teacher, { instructorId: null, course })).toEqual(teacher.user);
      expectForbidden(() => assertCanTeachGroup(groupTeacher, { instructorId: null, course }));
    });

    it("un alumno nunca enseña", () => {
      expectForbidden(() => assertCanTeachGroup(student, { instructorId: "student-1", course }));
    });
  });

  describe("acciones solo de la organización (pagos, certificados)", () => {
    it("OWNER y ADMIN confirman pagos y emiten certificados", () => {
      expect(assertOrgAdmin(owner, ORG)).toEqual(owner.user);
      expect(assertOrgAdmin(admin, ORG)).toEqual(admin.user);
    });

    it("el docente no confirma pagos ni emite certificados", () => {
      expectForbidden(() => assertOrgAdmin(teacher, ORG), /Solo la organización/);
      expectForbidden(() => assertOrgAdmin(student, ORG));
    });

    it("un admin no actúa sobre recursos de otra organización", () => {
      expectForbidden(() => assertOrgAdmin(admin, OTHER_ORG), /otra organización/);
      expectForbidden(() => assertOrgAdmin(admin, null));
    });

    it("solo el OWNER transfiere la organización o gestiona admins", () => {
      expect(assertOrgOwner(owner, ORG)).toEqual(owner.user);
      expectForbidden(() => assertOrgOwner(admin, ORG), /propietario/);
    });
  });

  describe("alcance de listados", () => {
    it("la organización ve todos sus cursos y matrículas", () => {
      expect(staffCourseScope(admin)).toEqual({ organizationId: ORG });
      expect(staffEnrollmentScope(admin)).toEqual({ course: { organizationId: ORG } });
    });

    it("el docente no ve cursos ajenos: solo los suyos o donde enseña un grupo", () => {
      expect(staffCourseScope(teacher)).toEqual({
        organizationId: ORG,
        OR: [{ instructorId: "teacher-1" }, { groups: { some: { instructorId: "teacher-1" } } }],
      });
      const scope = staffEnrollmentScope(teacher);
      expect(scope.course).toEqual({ organizationId: ORG });
      expect(scope).toHaveProperty("OR");
    });
  });

  it("AC-10: assertOwnsEnrollment deniega acceso a datos de otro estudiante con 403", () => {
    expect(assertOwnsEnrollment(studentSession, "student-1")).toEqual(studentSession.user);
    expectForbidden(() => assertOwnsEnrollment(studentSession, "student-2"), /No tienes permiso/);
  });

  it("assertCanSubmitAssessment verifica propiedad de matrícula y estado ACTIVE", () => {
    expect(
      assertCanSubmitAssessment(studentSession, { userId: "student-1", status: "ACTIVE" }),
    ).toEqual(studentSession.user);
    expect(() =>
      assertCanSubmitAssessment(studentSession, { userId: "student-2", status: "ACTIVE" }),
    ).toThrow(AuthorizationError);
    expect(() =>
      assertCanSubmitAssessment(studentSession, { userId: "student-1", status: "PENDING" }),
    ).toThrowError(/matrícula activa/);
  });
});
