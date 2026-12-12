import { beforeEach, describe, expect, it, vi } from "vitest";
import { membershipLookup } from "./mocks/memberships";

vi.mock("server-only", () => ({}));

const dbMock = {
  enrollment: { findUnique: vi.fn() },
  auditLog: { findFirst: vi.fn() },
  organizationMember: { findUnique: vi.fn() },
};

vi.mock("@/server/db", () => ({ db: dbMock }));

const { getReceiptProps, renderReceiptPdf } = await import("../server/services/receipt.service");

const STUDENT_SESSION = {
  user: { id: "u-rosa", name: "Rosa Quispe", email: "rosa.quispe@avala.pe", role: "STUDENT" },
} as never;
const OTHER_STUDENT_SESSION = {
  user: { id: "u-maria", name: "María Ñiquen", email: "maria.niquen@avala.pe", role: "STUDENT" },
} as never;
const ADMIN_SESSION = {
  user: { id: "u-owner", name: "Profe Admin", email: "profe@avala.pe", role: "ADMIN" },
} as never;
const TEACHER_SESSION = {
  user: { id: "u-doc", name: "Carlos Docente", email: "docente@avala.pe", role: "INSTRUCTOR" },
} as never;
const OTHER_ORG_ADMIN_SESSION = {
  user: { id: "u-other-org", name: "Admin Otra", email: "admin@otra.pe", role: "ADMIN" },
} as never;

function makeEnrollment(overrides: Record<string, unknown> = {}) {
  return {
    id: "enr-1",
    userId: "u-rosa",
    status: "ACTIVE",
    receiptNumber: "R-000143",
    activatedAt: new Date("2026-06-08T15:30:00Z"),
    paymentMethod: "YAPE",
    paymentOperationCode: "04582193",
    paymentAmountReceived: 450,
    user: {
      name: "Rosa Quispe",
      email: "rosa.quispe@avala.pe",
      documentType: "DNI",
      documentNumber: "70125821",
    },
    course: {
      title: "Rescate en Altura",
      pricePen: 450,
      organization: {
        id: "org-1",
        name: "Altura Segura",
        legalName: "Altura Segura SAC",
        ruc: "20601234567",
        city: "Lima",
        initials: "AS",
        accentColor: "#E8590C",
        paymentsWhatsapp: "+51987654321",
        contactPhone: null,
        bankName: "BCP",
      },
    },
    group: { name: "Grupo Enero", pricePen: 450 },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  dbMock.organizationMember.findUnique.mockImplementation(
    membershipLookup({
      "org-1:u-owner": "OWNER",
      "org-1:u-doc": "INSTRUCTOR",
      "org-2:u-other-org": "OWNER",
    }),
  );
  dbMock.enrollment.findUnique.mockResolvedValue(makeEnrollment());
  dbMock.auditLog.findFirst.mockResolvedValue({
    createdAt: new Date("2026-06-08T16:15:00Z"), // 11:15 a. m. Lima
    actor: { name: "Lucía Paredes" },
  });
});

describe("receipt.service · getReceiptProps y renderReceiptPdf", () => {
  it("lo pueden descargar la propia alumna y un admin de la organización, usando CONFIRM_PAYMENT del AuditLog", async () => {
    const byStudent = await getReceiptProps(STUDENT_SESSION, "enr-1");
    expect(byStudent).toMatchObject({
      number: "R-000143",
      studentName: "Rosa Quispe",
      document: "DNI 70125821",
      email: "rosa.quispe@avala.pe",
      concept: "Matrícula · Rescate en Altura · Grupo Enero",
      amount: "S/ 450.00",
      method: "Yape · op. 04582193",
      org: {
        name: "Altura Segura SAC",
        initials: "AS",
        line: "RUC 20601234567 · Lima",
        whatsapp: "987 654 321",
      },
    });
    expect(byStudent.confirmedBy).toContain("Confirmado por Lucía Paredes (Altura Segura)");
    expect(dbMock.auditLog.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { action: "CONFIRM_PAYMENT", targetType: "Enrollment", targetId: "enr-1" },
      }),
    );

    const byAdmin = await getReceiptProps(ADMIN_SESSION, "enr-1");
    expect(byAdmin.number).toBe("R-000143");
  });

  it("deniega el acceso sin sesión (401) y a otra alumna, docente o admin de otra org (404)", async () => {
    await expect(getReceiptProps(null, "enr-1")).rejects.toMatchObject({ statusCode: 401 });
    await expect(getReceiptProps(OTHER_STUDENT_SESSION, "enr-1")).rejects.toMatchObject({
      statusCode: 404,
    });
    await expect(getReceiptProps(TEACHER_SESSION, "enr-1")).rejects.toMatchObject({
      statusCode: 404,
    });
    await expect(getReceiptProps(OTHER_ORG_ADMIN_SESSION, "enr-1")).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("exige receiptNumber, activatedAt y estado ACTIVE o COMPLETED", async () => {
    dbMock.enrollment.findUnique.mockResolvedValueOnce(makeEnrollment({ receiptNumber: null }));
    await expect(getReceiptProps(STUDENT_SESSION, "enr-1")).rejects.toMatchObject({
      statusCode: 404,
    });

    dbMock.enrollment.findUnique.mockResolvedValueOnce(makeEnrollment({ activatedAt: null }));
    await expect(getReceiptProps(STUDENT_SESSION, "enr-1")).rejects.toMatchObject({
      statusCode: 404,
    });

    dbMock.enrollment.findUnique.mockResolvedValueOnce(makeEnrollment({ status: "PENDING" }));
    await expect(getReceiptProps(STUDENT_SESSION, "enr-1")).rejects.toMatchObject({
      statusCode: 404,
    });

    dbMock.enrollment.findUnique.mockResolvedValueOnce(makeEnrollment({ status: "COMPLETED" }));
    const completed = await getReceiptProps(STUDENT_SESSION, "enr-1");
    expect(completed.number).toBe("R-000143");
  });

  it("renderReceiptPdf genera un PDF válido que empieza con %PDF", async () => {
    const props = await getReceiptProps(STUDENT_SESSION, "enr-1");
    const bytes = await renderReceiptPdf(props);

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.byteLength).toBeGreaterThan(500);
    const header = new TextDecoder().decode(bytes.slice(0, 4));
    expect(header).toBe("%PDF");
  });
});
