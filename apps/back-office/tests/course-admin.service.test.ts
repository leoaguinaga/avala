import { beforeEach, describe, expect, it, vi } from "vitest";
import { membershipLookup } from "./mocks/memberships";

vi.mock("server-only", () => ({}));

const txMock = {
  course: { update: vi.fn() },
  courseGroup: { updateMany: vi.fn() },
  assessment: { updateMany: vi.fn() },
};

const dbMock = {
  course: {
    count: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  organizationMember: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  orgSigner: { findMany: vi.fn() },
  $transaction: vi.fn(async (fn: (tx: typeof txMock) => unknown) => fn(txMock)),
};

const auditMock = vi.fn();

vi.mock("@/server/db", () => ({ db: dbMock }));
vi.mock("@/server/audit", () => ({ recordAudit: auditMock }));
vi.mock("@/server/org-access", async (orig) => {
  const actual = await orig<typeof import("@/server/org-access")>();
  return {
    ...actual,
    requireActiveOrgRole: vi.fn(async (session: { user: { id: string } }, allowed?: string[]) => {
      const role = session.user.id === "u-owner" ? "OWNER" : "INSTRUCTOR";
      if (allowed && !allowed.includes(role)) {
        const { AuthorizationError } = await import("@/server/policies");
        throw new AuthorizationError("Sin permiso", 403);
      }
      return {
        organizationId: "org-1",
        role,
        user: session.user,
      };
    }),
  };
});

const { assignInstructors, createDraftCourse, updateCertificateSettings, updateCourseInfo } =
  await import("../server/services/course-admin.service");

const OWNER_SESSION = {
  user: { id: "u-owner", name: "Profe Admin", email: "profe@avala.pe", role: "ADMIN" },
} as never;
const DOCENTE_SESSION = {
  user: { id: "u-doc", name: "Carlos Docente", email: "docente@avala.pe", role: "INSTRUCTOR" },
} as never;

beforeEach(() => {
  vi.clearAllMocks();
  dbMock.organizationMember.findUnique.mockImplementation(
    membershipLookup({
      "org-1:u-owner": "OWNER",
      "org-1:u-doc": "INSTRUCTOR",
    }),
  );
  dbMock.course.findUnique.mockResolvedValue({
    id: "c-1",
    slug: "rescate-en-altura-2026",
    title: "Rescate en Altura",
    organizationId: "org-1",
    instructorId: "u-owner",
  });
});

describe("course-admin.service · escritura exclusiva de la organización", () => {
  it("createDraftCourse crea un borrador con Semana 1 y audita CREATE_COURSE", async () => {
    dbMock.course.count.mockResolvedValueOnce(2);
    dbMock.course.findUnique.mockResolvedValueOnce(null);
    dbMock.course.create.mockResolvedValueOnce({ id: "c-new", slug: "curso-nuevo-3-ab12" });

    const created = await createDraftCourse(OWNER_SESSION);

    expect(created).toEqual({ id: "c-new", slug: "curso-nuevo-3-ab12" });
    expect(dbMock.course.create.mock.calls[0]![0].data).toMatchObject({
      title: "Curso nuevo 3",
      organizationId: "org-1",
      instructorId: "u-owner",
      modules: { create: [{ title: "Semana 1", order: 0 }] },
    });
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "CREATE_COURSE", organizationId: "org-1" }),
    );
  });

  it("assignInstructors asigna docente del curso y de grupos validando pertenencia al equipo", async () => {
    dbMock.organizationMember.findMany.mockResolvedValueOnce([{ userId: "u-doc" }]);

    await assignInstructors(OWNER_SESSION, "c-1", {
      instructorId: "u-doc",
      groups: [{ groupId: "g-1", instructorId: "u-doc" }],
    });

    expect(txMock.course.update).toHaveBeenCalledWith({
      where: { id: "c-1" },
      data: { instructorId: "u-doc" },
    });
    expect(txMock.courseGroup.updateMany).toHaveBeenCalledWith({
      where: { id: "g-1", courseId: "c-1" },
      data: { instructorId: "u-doc" },
    });
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "ASSIGN_INSTRUCTOR" }),
      txMock,
    );

    // Usuario ajeno al equipo -> 400
    dbMock.organizationMember.findMany.mockResolvedValueOnce([]);
    await expect(
      assignInstructors(OWNER_SESSION, "c-1", { instructorId: "u-ajeno", groups: [] }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("updateCourseInfo valida resumen <= 600, slug único y persiste cambios", async () => {
    const valid = {
      title: "Rescate Vertical Avanzado",
      summary: "A".repeat(600),
      hours: 32,
      level: "Avanzado",
      pricePen: 520,
      defaultSeats: 25,
      instructorId: "u-doc",
      slug: "rescate-vertical-avanzado",
    };

    // findUnique: 1ra llamada = adminCourse, 2da llamada = slug libre
    dbMock.course.findUnique
      .mockResolvedValueOnce({
        id: "c-1",
        slug: "rescate-en-altura-2026",
        title: "Rescate en Altura",
        organizationId: "org-1",
        instructorId: "u-owner",
      })
      .mockResolvedValueOnce(null);
    dbMock.course.update.mockResolvedValueOnce({ slug: valid.slug });

    const res = await updateCourseInfo(OWNER_SESSION, "c-1", valid);
    expect(res).toEqual({ slug: valid.slug });
    expect(dbMock.course.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "c-1" },
        data: expect.objectContaining({ title: valid.title, pricePen: 520 }),
      }),
    );

    // Resumen > 600 falla validación Zod
    await expect(
      updateCourseInfo(OWNER_SESSION, "c-1", { ...valid, summary: "A".repeat(601) }),
    ).rejects.toThrow("600");
  });

  it("updateCertificateSettings guarda certSignerIds=[] cuando se seleccionan todos y actualiza tareas requeridas", async () => {
    dbMock.orgSigner.findMany.mockResolvedValueOnce([{ id: "sig-1" }, { id: "sig-2" }]);

    await updateCertificateSettings(OWNER_SESSION, "c-1", {
      minGrade: 15,
      requireExam: true,
      validityMonths: 24,
      autoIssue: true,
      signerIds: ["sig-1", "sig-2"],
      required: [{ id: "task-1", required: true }],
    });

    expect(txMock.course.update).toHaveBeenCalledWith({
      where: { id: "c-1" },
      data: {
        certMinGrade: 15,
        certRequireExam: true,
        certValidityMonths: 24,
        certAutoIssue: true,
        certSignerIds: [], // todos elegidos = lista vacía
      },
    });
    expect(txMock.assessment.updateMany).toHaveBeenCalledWith({
      where: { id: "task-1", courseId: "c-1", kind: { in: ["TASK", "QUIZ"] } },
      data: { required: true },
    });

    // Subconjunto explícito se almacena tal cual
    dbMock.orgSigner.findMany.mockResolvedValueOnce([{ id: "sig-1" }, { id: "sig-2" }]);
    await updateCertificateSettings(OWNER_SESSION, "c-1", {
      minGrade: 14,
      requireExam: false,
      validityMonths: null,
      autoIssue: false,
      signerIds: ["sig-1"],
      required: [],
    });
    expect(txMock.course.update.mock.calls[1]![0].data.certSignerIds).toEqual(["sig-1"]);
  });

  it("el docente recibe 403 en todas las mutaciones de course-admin.service", async () => {
    await expect(createDraftCourse(DOCENTE_SESSION)).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      assignInstructors(DOCENTE_SESSION, "c-1", { instructorId: "u-doc", groups: [] }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      updateCourseInfo(DOCENTE_SESSION, "c-1", {
        title: "Intento Docente",
        summary: "Resumen",
        hours: 10,
        level: "Básico",
        pricePen: 100,
        defaultSeats: 20,
        instructorId: "u-doc",
        slug: "rescate-en-altura-2026",
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      updateCertificateSettings(DOCENTE_SESSION, "c-1", {
        minGrade: 14,
        requireExam: true,
        validityMonths: null,
        autoIssue: false,
        signerIds: [],
        required: [],
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
