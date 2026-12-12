import { beforeEach, describe, expect, it, vi } from "vitest";
import { membershipLookup } from "./mocks/memberships";
import type { OrgAccess } from "../server/policies";

vi.mock("server-only", () => ({}));

const dbMock = {
  ticket: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  courseGroup: { count: vi.fn() },
  organizationMember: { findUnique: vi.fn() },
};

const auditMock = vi.fn();

vi.mock("@/server/db", () => ({ db: dbMock }));
vi.mock("@/server/audit", () => ({ recordAudit: auditMock }));

const { closeTicket, listHelpTickets } = await import("../server/services/org-help.service");

const ADMIN_ACCESS: OrgAccess = {
  organizationId: "org-1",
  role: "OWNER",
  user: { id: "u-owner", name: "Profe Admin", email: "profe@avala.pe" },
};

const TEACHER_ACCESS: OrgAccess = {
  organizationId: "org-1",
  role: "INSTRUCTOR",
  user: { id: "u-doc", name: "Carlos Docente", email: "docente@avala.pe" },
};

const ADMIN_SESSION = { user: ADMIN_ACCESS.user } as never;
const TEACHER_SESSION = { user: TEACHER_ACCESS.user } as never;

beforeEach(() => {
  vi.clearAllMocks();
  dbMock.organizationMember.findUnique.mockImplementation(
    membershipLookup({
      "org-1:u-owner": "OWNER",
      "org-1:u-doc": "INSTRUCTOR",
    }),
  );
});

describe("org-help.service · listHelpTickets", () => {
  it("la organización ve todas las consultas y arma el contexto y tip de pago", async () => {
    const now = new Date("2026-06-15T15:00:00-05:00");
    dbMock.ticket.findMany.mockResolvedValueOnce([
      {
        id: "t-pay",
        category: "PAYMENT",
        subject: "Ya envié mi Yape",
        message: "Adjunté el comprobante hoy.",
        status: "OPEN",
        answer: null,
        createdAt: now,
        course: { id: "c-1", title: "Rescate en Altura" },
        user: {
          name: "Jorge Ruiz",
          enrollments: [
            {
              courseId: "c-1",
              status: "PENDING",
              paymentSubmittedAt: now,
              observedReason: null,
              group: { name: "Grupo Junio", scheduleLabel: "jue 7:00 p. m." },
            },
          ],
        },
      },
      {
        id: "t-content",
        category: "CONTENT",
        subject: "Duda sobre nudo ocho",
        message: "¿Cómo se asegura el cabo libre?",
        status: "CLOSED",
        answer: "Con un nudo pescador doble.",
        createdAt: now,
        course: { id: "c-1", title: "Rescate en Altura" },
        user: {
          name: "Rosa Quispe",
          enrollments: [
            {
              courseId: "c-1",
              status: "ACTIVE",
              paymentSubmittedAt: now,
              observedReason: null,
              group: null,
            },
          ],
        },
      },
    ]);

    const tickets = await listHelpTickets(ADMIN_ACCESS, now);
    expect(dbMock.ticket.findMany.mock.calls[0]![0].where).toEqual({ organizationId: "org-1" });
    expect(tickets).toHaveLength(2);
    expect(tickets[0]).toMatchObject({
      id: "t-pay",
      owner: "org",
      status: "open",
      canAnswer: true,
      groupText: "Grupo Junio · jue 7:00 p. m.",
    });
    expect(tickets[0]!.tip).toContain("Pagos › Por confirmar");
    expect(tickets[1]).toMatchObject({
      id: "t-content",
      owner: "teacher",
      status: "answered",
      enrollmentText: "Activa · ya entra al aula",
    });
  });

  it("el docente filtra únicamente consultas de CONTENT de sus cursos", async () => {
    dbMock.ticket.findMany.mockResolvedValueOnce([]);
    await listHelpTickets(TEACHER_ACCESS);

    expect(dbMock.ticket.findMany.mock.calls[0]![0].where).toMatchObject({
      organizationId: "org-1",
      category: "CONTENT",
      course: {
        organizationId: "org-1",
        OR: [{ instructorId: "u-doc" }, { groups: { some: { instructorId: "u-doc" } } }],
      },
    });
  });
});

describe("org-help.service · closeTicket", () => {
  it("el docente no puede cerrar consultas de pagos ni de cursos ajenos (403)", async () => {
    dbMock.ticket.findUnique.mockResolvedValueOnce({
      id: "t-pay",
      organizationId: "org-1",
      userId: "u-student",
      category: "PAYMENT",
      course: { id: "c-1", instructorId: "u-doc" },
    });

    await expect(closeTicket(TEACHER_SESSION, "t-pay")).rejects.toMatchObject({ statusCode: 403 });
    expect(dbMock.ticket.update).not.toHaveBeenCalled();

    // Consulta de contenido de un curso que no dicta
    dbMock.ticket.findUnique.mockResolvedValueOnce({
      id: "t-other",
      organizationId: "org-1",
      userId: "u-student",
      category: "CONTENT",
      course: { id: "c-2", instructorId: "u-owner" },
    });
    dbMock.courseGroup.count.mockResolvedValueOnce(0);

    await expect(closeTicket(TEACHER_SESSION, "t-other")).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it("el docente cierra consultas de contenido de sus cursos y la org cierra cualquiera dejando AuditLog", async () => {
    // Docente en su curso
    dbMock.ticket.findUnique.mockResolvedValueOnce({
      id: "t-content",
      organizationId: "org-1",
      userId: "u-student",
      category: "CONTENT",
      course: { id: "c-1", instructorId: "u-doc" },
    });

    await closeTicket(TEACHER_SESSION, "t-content");
    expect(dbMock.ticket.update).toHaveBeenCalledWith({
      where: { id: "t-content" },
      data: { status: "CLOSED" },
    });
    expect(auditMock).toHaveBeenCalledWith({
      actorId: "u-doc",
      action: "CLOSE_TICKET",
      target: { type: "User", id: "u-student" },
      organizationId: "org-1",
      metadata: { ticketId: "t-content", category: "CONTENT" },
    });

    // Org cierra una de pagos
    auditMock.mockClear();
    dbMock.ticket.findUnique.mockResolvedValueOnce({
      id: "t-pay",
      organizationId: "org-1",
      userId: "u-student",
      category: "PAYMENT",
      course: { id: "c-1", instructorId: "u-doc" },
    });

    await closeTicket(ADMIN_SESSION, "t-pay");
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "u-owner",
        action: "CLOSE_TICKET",
        metadata: { ticketId: "t-pay", category: "PAYMENT" },
      }),
    );
  });
});
