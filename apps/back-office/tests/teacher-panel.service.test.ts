import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OrgAccess } from "../server/policies";

vi.mock("server-only", () => ({}));

const dbMock = {
  organization: { findUniqueOrThrow: vi.fn() },
  course: { findMany: vi.fn() },
  courseGroup: { findMany: vi.fn() },
  enrollment: { findMany: vi.fn(), count: vi.fn() },
  invitation: { findMany: vi.fn() },
  submission: { count: vi.fn() },
  certificate: { count: vi.fn() },
  orgSigner: { count: vi.fn() },
  ticket: { count: vi.fn() },
  user: { count: vi.fn() },
};

const getTeamCountsMock = vi.fn();

vi.mock("@/server/db", () => ({ db: dbMock }));
vi.mock("@/server/services/team.service", () => ({ getTeamCounts: getTeamCountsMock }));

const { ALL_GROUPS, getGroupStudents, getPanelShell } =
  await import("../server/services/teacher-panel.service");
import type { VisibleCourse } from "../server/services/teacher-panel.service";

const ADMIN_ACCESS: OrgAccess = {
  organizationId: "org-1",
  role: "OWNER",
  user: { id: "u-owner", name: "Profe Admin", email: "profe@avala.pe" },
};

const GROUP_TEACHER_ACCESS: OrgAccess = {
  organizationId: "org-1",
  role: "INSTRUCTOR",
  user: { id: "u-group-doc", name: "Docente Grupo", email: "docente@avala.pe" },
};

const COURSE = {
  id: "c-1",
  slug: "rescate-en-altura-2026",
  title: "Rescate en Altura",
  summary: "Curso técnico",
  category: "Seguridad",
  hours: 24,
  level: "Intermedio",
  pricePen: 450 as unknown as VisibleCourse["pricePen"],
  published: true,
  archivedAt: null,
  blockLabel: "WEEK",
  organizationId: "org-1",
  instructorId: "u-owner",
  instructor: { name: "Profe Admin" },
  canEdit: true,
} as VisibleCourse;

function makeEnrollmentRow(id: string, name: string, email: string, status = "ACTIVE") {
  return {
    id,
    status,
    lastAccessAt: status === "ACTIVE" ? new Date("2026-06-10T15:00:00Z") : null,
    user: { name, email, documentType: "DNI", documentNumber: "70123456" },
    course: { title: COURSE.title, modules: [{ _count: { lessons: 4 } }] },
    group: { name: "Grupo Enero" },
    _count: { progress: 2 },
    submissions: [],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("teacher-panel.service · getGroupStudents", () => {
  const groups = [
    {
      id: "g-1",
      name: "Grupo Enero",
      scheduleLabel: "jue 7:00 p. m.",
      startsAt: new Date("2026-01-05T05:00:00Z"),
      endsAt: null,
    },
    {
      id: "g-2",
      name: "Grupo Marzo",
      scheduleLabel: "sáb 9:00 a. m.",
      startsAt: new Date("2026-03-02T05:00:00Z"),
      endsAt: null,
    },
  ];

  it("permite ALL_GROUPS al dueño/org y fusiona invitaciones pendientes sin duplicar alumnos ya matriculados", async () => {
    dbMock.courseGroup.findMany.mockResolvedValueOnce(groups);
    dbMock.enrollment.findMany.mockResolvedValueOnce([
      makeEnrollmentRow("e-1", "Rosa Quispe", "rosa.quispe@avala.pe", "ACTIVE"),
      makeEnrollmentRow("e-2", "Jorge Ruiz", "jorge@avala.pe", "PENDING"),
    ]);
    dbMock.invitation.findMany.mockResolvedValueOnce([
      // Duplicado (case-insensitive) con Rosa ya matriculada -> debe filtrarse
      {
        id: "inv-dup",
        name: "Rosa Quispe",
        email: "ROSA.QUISPE@avala.pe",
        documentNumber: "70123456",
        expiresAt: new Date("2026-12-31T00:00:00Z"),
      },
      // Invitación nueva -> debe aparecer como fila kind: "invitation"
      {
        id: "inv-new",
        name: "Ana Invitada",
        email: "ana.invitada@avala.pe",
        documentNumber: "70999888",
        expiresAt: new Date("2026-12-31T00:00:00Z"),
      },
    ]);

    const res = await getGroupStudents(ADMIN_ACCESS, COURSE, ALL_GROUPS);

    expect(res.all).toBe(true);
    expect(res.selected).toBeNull();
    expect(res.canInvite).toBe(true);
    expect(res.students.map((s) => ({ id: s.enrollmentId, kind: s.kind, state: s.state }))).toEqual(
      [
        { id: "inv-new", kind: "invitation", state: "invitation" },
        { id: "e-2", kind: "enrollment", state: "to_confirm" },
        { id: "e-1", kind: "enrollment", state: "in_progress" },
      ],
    );

    // El where de enrollment incluye todos los estados para dueño/org
    expect(dbMock.enrollment.findMany.mock.calls[0]![0].where.status.in).toEqual([
      "ACTIVE",
      "COMPLETED",
      "PENDING",
      "OBSERVED",
    ]);
  });

  it("el docente de grupo no puede usar ALL_GROUPS, no ve invitaciones y solo ve ACTIVE/COMPLETED de sus grupos", async () => {
    dbMock.courseGroup.findMany.mockResolvedValueOnce([groups[0]!]);
    dbMock.enrollment.findMany.mockResolvedValueOnce([
      makeEnrollmentRow("e-1", "Rosa Quispe", "rosa.quispe@avala.pe", "ACTIVE"),
    ]);

    const res = await getGroupStudents(
      GROUP_TEACHER_ACCESS,
      { ...COURSE, canEdit: false },
      ALL_GROUPS,
    );

    expect(res.all).toBe(false);
    expect(res.selected?.id).toBe("g-1");
    expect(res.canInvite).toBe(false);
    expect(dbMock.invitation.findMany).not.toHaveBeenCalled();

    // Visible groups restringido a instructorId del docente
    expect(dbMock.courseGroup.findMany.mock.calls[0]![0].where).toMatchObject({
      courseId: COURSE.id,
      instructorId: GROUP_TEACHER_ACCESS.user.id,
    });
    // Matrículas restringidas a ACTIVE/COMPLETED y al grupo seleccionado
    expect(dbMock.enrollment.findMany.mock.calls[0]![0].where).toMatchObject({
      courseId: COURSE.id,
      groupId: "g-1",
      status: { in: ["ACTIVE", "COMPLETED"] },
    });
  });
});

describe("teacher-panel.service · getPanelShell", () => {
  function setupAdminShellMocks(ticketsTotal = 7) {
    dbMock.organization.findUniqueOrThrow.mockResolvedValue({
      name: "Altura Segura",
      initials: "AS",
      accentColor: "#E8590C",
      logoUrl: null,
    });
    dbMock.course.findMany.mockResolvedValue([
      {
        slug: "rescate-en-altura-2026",
        title: "Rescate en Altura",
        instructorId: "u-owner",
        published: true,
        _count: {
          assessments: 3,
          modules: 4,
          groups: 2,
          enrollments: 5,
          invitations: 2,
        },
      },
      {
        slug: "curso-borrador",
        title: "Curso Nuevo",
        instructorId: "u-group-doc",
        published: false,
        _count: {
          assessments: 0,
          modules: 1,
          groups: 0,
          enrollments: 0,
          invitations: 0,
        },
      },
    ]);
    dbMock.submission.count.mockResolvedValue(2); // toGradeCount
    dbMock.enrollment.count
      .mockResolvedValueOnce(3) // paymentsCount
      .mockResolvedValueOnce(1) // certificatesCount (toIssue)
      .mockResolvedValueOnce(4); // reservationsCount
    dbMock.certificate.count
      .mockResolvedValueOnce(10) // issuedCount
      .mockResolvedValueOnce(1); // revokedCount
    dbMock.orgSigner.count.mockResolvedValue(2);
    getTeamCountsMock.mockResolvedValue({ members: 3, invites: 1 });
    dbMock.ticket.count
      .mockResolvedValueOnce(ticketsTotal) // total
      .mockResolvedValueOnce(2); // open
    dbMock.user.count.mockResolvedValue(23); // studentsTotal
  }

  it("devuelve conteos completos y coherentes por curso y organización para el propietario", async () => {
    setupAdminShellMocks(250);

    const shell = await getPanelShell(ADMIN_ACCESS);

    expect(shell.isOrgAdmin).toBe(true);
    expect(shell.isOwner).toBe(true);
    expect(shell.courseCounts).toEqual({ published: 1, draft: 1 });
    // pendingCount = toGrade (2) + payments (3) + certsToIssue (1)
    expect(shell.pendingCount).toBe(6);
    expect(shell.tickets).toEqual({ total: 200, open: 2 }); // cap 200 coincide con take: 200 de listHelpTickets
    expect(shell.studentsTotal).toBe(23);
    expect(shell.courses).toEqual([
      {
        slug: "rescate-en-altura-2026",
        title: "Rescate en Altura",
        canEdit: true,
        teaches: true,
        certItems: 3,
        published: true,
        editions: 2,
        groupRows: 7, // 5 enrollments + 2 invitations
        blocks: 4,
      },
      {
        slug: "curso-borrador",
        title: "Curso Nuevo",
        canEdit: true,
        teaches: false,
        certItems: 0,
        published: false,
        editions: 0,
        groupRows: 0,
        blocks: 1,
      },
    ]);

    // Coherencia de consultas: los where de getPanelShell coinciden con los de sus páginas
    const courseQuery = dbMock.course.findMany.mock.calls[0]![0];
    expect(courseQuery.where).toMatchObject({ organizationId: "org-1", archivedAt: null });
    expect(courseQuery.select._count.select.assessments).toEqual({
      where: { kind: { not: "EXAM" } },
    });
    expect(courseQuery.select._count.select.groups).toEqual({
      where: { cancelledAt: null },
    });
    expect(courseQuery.select._count.select.enrollments).toEqual({
      where: { status: { in: ["ACTIVE", "COMPLETED", "PENDING", "OBSERVED"] } },
    });
    expect(courseQuery.select._count.select.invitations).toEqual({
      where: { role: "STUDENT", acceptedAt: null },
    });
    expect(dbMock.user.count.mock.calls[0]![0].where).toEqual({
      enrollments: { some: { course: { organizationId: "org-1" } } },
    });
    expect(dbMock.ticket.count.mock.calls[1]![0].where).toEqual({
      organizationId: "org-1",
      status: "OPEN",
      answer: null,
    });
  });

  it("para el docente pone todos los conteos exclusivos de la organización en 0", async () => {
    dbMock.organization.findUniqueOrThrow.mockResolvedValue({
      name: "Altura Segura",
      initials: "AS",
      accentColor: "#E8590C",
      logoUrl: null,
    });
    dbMock.course.findMany.mockResolvedValue([
      {
        slug: "rescate-en-altura-2026",
        title: "Rescate en Altura",
        instructorId: "u-group-doc",
        published: true,
        _count: { assessments: 2, modules: 3, groups: 1, enrollments: 4, invitations: 0 },
      },
    ]);
    dbMock.submission.count.mockResolvedValue(3);

    const shell = await getPanelShell(GROUP_TEACHER_ACCESS);

    expect(shell.isOrgAdmin).toBe(false);
    expect(shell.isOwner).toBe(false);
    expect(shell.roleLabel).toBe("Docente");
    expect(shell.toGradeCount).toBe(3);
    expect(shell.pendingCount).toBe(3);
    expect(shell.paymentsCount).toBe(0);
    expect(shell.reservationsCount).toBe(0);
    expect(shell.certificates).toEqual({ toIssue: 0, issued: 0, revoked: 0 });
    expect(shell.signersCount).toBe(0);
    expect(shell.team).toEqual({ members: 0, invites: 0 });
    expect(shell.tickets).toEqual({ total: 0, open: 0 });
    expect(shell.studentsTotal).toBe(0);
    expect(shell.courses[0]?.canEdit).toBe(true);

    // No consulta tablas exclusivas de la org
    expect(dbMock.enrollment.count).not.toHaveBeenCalled();
    expect(dbMock.certificate.count).not.toHaveBeenCalled();
    expect(dbMock.orgSigner.count).not.toHaveBeenCalled();
    expect(dbMock.ticket.count).not.toHaveBeenCalled();
    expect(dbMock.user.count).not.toHaveBeenCalled();
    expect(getTeamCountsMock).not.toHaveBeenCalled();
  });
});
