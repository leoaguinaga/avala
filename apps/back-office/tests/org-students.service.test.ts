import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OrgAccess } from "../server/policies";

vi.mock("server-only", () => ({}));

const dbMock = {
  organization: { findUniqueOrThrow: vi.fn() },
  course: { findMany: vi.fn() },
  user: { findMany: vi.fn() },
};

vi.mock("@/server/db", () => ({ db: dbMock }));
vi.mock("@/server/audit", () => ({ recordAudit: vi.fn(), recordAuditSafe: vi.fn() }));
vi.mock("@/server/org-access", () => ({ requireOrgRole: vi.fn() }));
vi.mock("@/server/services/access-email.service", () => ({
  INVITATION_DAYS: 14,
  generateSecureToken: vi.fn(() => "tok"),
  notifyEnrollmentActivated: vi.fn(),
  sendInvitationEmail: vi.fn(),
}));

const { ORG_STUDENTS_PAGE, listOrgStudents, parseOrgStudentsTab, personState } =
  await import("../server/services/org-students.service");

const NOW = new Date("2026-06-15T15:00:00-05:00");
const FUTURE = new Date("2026-06-20T15:00:00-05:00");
const PAST = new Date("2026-06-01T15:00:00-05:00");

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

beforeEach(() => {
  vi.clearAllMocks();
});

describe("org-students.service · personState", () => {
  it("resuelve ok, to-confirm, observed, reserved y expired respetando prioridad con matrículas mezcladas", () => {
    // to-confirm gana sobre todo (incluso si ya tiene una matrícula ACTIVE y otra OBSERVED)
    expect(
      personState(
        [
          { status: "ACTIVE", paymentSubmittedAt: PAST, reservedUntil: null },
          { status: "OBSERVED", paymentSubmittedAt: PAST, reservedUntil: null },
          { status: "PENDING", paymentSubmittedAt: PAST, reservedUntil: FUTURE },
        ],
        NOW,
      ),
    ).toBe("to-confirm");

    // observed gana sobre ACTIVE y reserved
    expect(
      personState(
        [
          { status: "ACTIVE", paymentSubmittedAt: PAST, reservedUntil: null },
          { status: "OBSERVED", paymentSubmittedAt: PAST, reservedUntil: null },
        ],
        NOW,
      ),
    ).toBe("observed");

    // ACTIVE o COMPLETED -> ok (gana sobre reserva vencida o vigente)
    expect(
      personState(
        [
          { status: "PENDING", paymentSubmittedAt: null, reservedUntil: PAST },
          { status: "COMPLETED", paymentSubmittedAt: PAST, reservedUntil: null },
        ],
        NOW,
      ),
    ).toBe("ok");

    // PENDING sin comprobante y reserva vigente (o sin límite) -> reserved
    expect(
      personState(
        [
          { status: "PENDING", paymentSubmittedAt: null, reservedUntil: PAST },
          { status: "PENDING", paymentSubmittedAt: null, reservedUntil: FUTURE },
        ],
        NOW,
      ),
    ).toBe("reserved");
    expect(
      personState([{ status: "PENDING", paymentSubmittedAt: null, reservedUntil: null }], NOW),
    ).toBe("reserved");

    // Solo reservas vencidas o canceladas -> expired
    expect(
      personState([{ status: "PENDING", paymentSubmittedAt: null, reservedUntil: PAST }], NOW),
    ).toBe("expired");
    expect(
      personState([{ status: "CANCELLED", paymentSubmittedAt: null, reservedUntil: null }], NOW),
    ).toBe("expired");
  });
});

describe("org-students.service · parseOrgStudentsTab", () => {
  it("acepta pestañas válidas y convierte cualquier basura o undefined a 'todos'", () => {
    expect(parseOrgStudentsTab("todos")).toBe("todos");
    expect(parseOrgStudentsTab("pago-pendiente")).toBe("pago-pendiente");
    expect(parseOrgStudentsTab("sin-acceso")).toBe("sin-acceso");
    expect(parseOrgStudentsTab(undefined)).toBe("todos");
    expect(parseOrgStudentsTab("")).toBe("todos");
    expect(parseOrgStudentsTab("otra-cosa")).toBe("todos");
  });
});

describe("org-students.service · listOrgStudents", () => {
  function makeUser(i: number, state: "ok" | "to-confirm" | "expired") {
    const enrollment =
      state === "ok"
        ? {
            status: "ACTIVE",
            paymentSubmittedAt: PAST,
            reservedUntil: null,
            lastAccessAt: PAST,
            courseId: "c1",
            groupId: "g1",
            course: { title: "Rescate en Altura" },
            certificate: i === 1 ? { status: "VALID" } : null,
          }
        : state === "to-confirm"
          ? {
              status: "PENDING",
              paymentSubmittedAt: PAST,
              reservedUntil: FUTURE,
              lastAccessAt: null,
              courseId: "c2",
              groupId: "g2",
              course: { title: "Espacios Confinados" },
              certificate: null,
            }
          : {
              status: "PENDING",
              paymentSubmittedAt: null,
              reservedUntil: PAST,
              lastAccessAt: null,
              courseId: "c1",
              groupId: "g1",
              course: { title: "Rescate en Altura" },
              certificate: null,
            };

    return {
      id: `u-${i}`,
      name: `Alumna ${String(i).padStart(2, "0")}`,
      email: `alumna${i}@avala.pe`,
      documentType: "DNI",
      documentNumber: `700000${String(i).padStart(2, "0")}`,
      enrollments: [enrollment],
    };
  }

  function setup25Users() {
    const users = [
      ...Array.from({ length: 18 }, (_, i) => makeUser(i + 1, "ok")),
      ...Array.from({ length: 4 }, (_, i) => makeUser(i + 19, "to-confirm")),
      ...Array.from({ length: 3 }, (_, i) => makeUser(i + 23, "expired")),
    ];
    dbMock.organization.findUniqueOrThrow.mockResolvedValue({ name: "Altura Segura" });
    dbMock.course.findMany.mockResolvedValue([]);
    dbMock.user.findMany.mockResolvedValue(users);
  }

  it("calcula conteos por pestaña y pagina de 20 en 20 (ORG_STUDENTS_PAGE)", async () => {
    expect(ORG_STUDENTS_PAGE).toBe(20);
    setup25Users();

    const p1 = await listOrgStudents(ADMIN_ACCESS, { tab: "todos", q: "", page: 1 }, NOW);
    expect(p1.counts).toEqual({ todos: 25, "pago-pendiente": 4, "sin-acceso": 3 });
    expect(p1.total).toBe(25);
    expect(p1.pages).toBe(2);
    expect(p1.page).toBe(1);
    expect(p1.rows).toHaveLength(20);
    expect(p1.courseCount).toBe(2);
    expect(p1.groupCount).toBe(2);

    setup25Users();
    const p2 = await listOrgStudents(ADMIN_ACCESS, { tab: "todos", q: "", page: 2 }, NOW);
    expect(p2.rows).toHaveLength(5);
    expect(p2.page).toBe(2);

    setup25Users();
    const pendingTab = await listOrgStudents(
      ADMIN_ACCESS,
      { tab: "pago-pendiente", q: "", page: 1 },
      NOW,
    );
    expect(pendingTab.total).toBe(4);
    expect(pendingTab.rows.every((r) => r.state === "to-confirm")).toBe(true);

    setup25Users();
    const noAccessTab = await listOrgStudents(
      ADMIN_ACCESS,
      { tab: "sin-acceso", q: "", page: 1 },
      NOW,
    );
    expect(noAccessTab.total).toBe(3);
    expect(noAccessTab.rows.every((r) => r.state === "expired")).toBe(true);
  });

  it("filtra por nombre, DNI y correo", async () => {
    setup25Users();
    const byName = await listOrgStudents(
      ADMIN_ACCESS,
      { tab: "todos", q: "Alumna 20", page: 1 },
      NOW,
    );
    expect(byName.rows.map((r) => r.userId)).toEqual(["u-20"]);

    setup25Users();
    const byDni = await listOrgStudents(
      ADMIN_ACCESS,
      { tab: "todos", q: "70000024", page: 1 },
      NOW,
    );
    expect(byDni.rows.map((r) => r.userId)).toEqual(["u-24"]);

    setup25Users();
    const byEmail = await listOrgStudents(
      ADMIN_ACCESS,
      { tab: "todos", q: "alumna5@avala.pe", page: 1 },
      NOW,
    );
    expect(byEmail.rows.map((r) => r.userId)).toEqual(["u-5"]);
  });

  it("bloquea a un docente con AuthorizationError 403 (assertOrgAdmin)", async () => {
    await expect(
      listOrgStudents(TEACHER_ACCESS, { tab: "todos", q: "", page: 1 }, NOW),
    ).rejects.toMatchObject({
      name: "AuthorizationError",
      statusCode: 403,
    });
    expect(dbMock.user.findMany).not.toHaveBeenCalled();
  });
});
