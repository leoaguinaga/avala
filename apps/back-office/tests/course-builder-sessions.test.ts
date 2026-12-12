import { beforeEach, describe, expect, it, vi } from "vitest";
import { membershipLookup } from "./mocks/memberships";

vi.mock("server-only", () => ({}));

const txMock = {
  blockSession: {
    count: vi.fn(),
    create: vi.fn(),
    findMany: vi.fn(),
    delete: vi.fn(),
    update: vi.fn(),
  },
  lesson: { updateMany: vi.fn() },
  assessment: { updateMany: vi.fn() },
};

const dbMock = {
  module: { findUnique: vi.fn() },
  course: { findUnique: vi.fn() },
  blockSession: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  lesson: { updateMany: vi.fn() },
  assessment: { updateMany: vi.fn() },
  organizationMember: { findUnique: vi.fn() },
  $transaction: vi.fn(async (fn: (tx: typeof txMock) => unknown) => fn(txMock)),
};

vi.mock("@/server/db", () => ({ db: dbMock }));
vi.mock("@/server/audit", () => ({ recordAudit: vi.fn() }));

const { addSession, deleteSession, moveToSession, renameSession } =
  await import("../server/services/course-builder.service");

const EDITOR_SESSION = {
  user: { id: "u-doc-owner", name: "Docente Dueño", email: "doc@avala.pe", role: "INSTRUCTOR" },
} as never;
const READONLY_SESSION = {
  user: { id: "u-doc-other", name: "Docente Grupo", email: "otro@avala.pe", role: "INSTRUCTOR" },
} as never;

beforeEach(() => {
  vi.clearAllMocks();
  dbMock.organizationMember.findUnique.mockImplementation(
    membershipLookup({
      "org-1:u-doc-owner": "INSTRUCTOR",
      "org-1:u-doc-other": "INSTRUCTOR",
    }),
  );
  dbMock.module.findUnique.mockResolvedValue({
    id: "m-1",
    courseId: "c-1",
    order: 2,
    title: "Semana 2",
  });
  dbMock.course.findUnique.mockResolvedValue({
    id: "c-1",
    slug: "rescate-en-altura-2026",
    organizationId: "org-1",
    instructorId: "u-doc-owner",
  });
});

describe("course-builder.service · sesiones del constructor", () => {
  it("addSession: la primera sesión absorbe los recursos y evaluaciones existentes del bloque", async () => {
    txMock.blockSession.count.mockResolvedValueOnce(0);
    txMock.blockSession.create.mockResolvedValueOnce({ id: "s-1" });

    await addSession(EDITOR_SESSION, "m-1", "Equipos y anclajes");

    expect(txMock.blockSession.create).toHaveBeenCalledWith({
      data: { moduleId: "m-1", title: "Equipos y anclajes", order: 1 },
      select: { id: true },
    });
    expect(txMock.lesson.updateMany).toHaveBeenCalledWith({
      where: { moduleId: "m-1" },
      data: { sessionId: "s-1" },
    });
    expect(txMock.assessment.updateMany).toHaveBeenCalledWith({
      where: { moduleId: "m-1" },
      data: { sessionId: "s-1" },
    });

    // Segunda sesión no reasigna ítems existentes
    vi.clearAllMocks();
    dbMock.organizationMember.findUnique.mockImplementation(
      membershipLookup({ "org-1:u-doc-owner": "INSTRUCTOR" }),
    );
    dbMock.module.findUnique.mockResolvedValue({
      id: "m-1",
      courseId: "c-1",
      order: 2,
      title: "Semana 2",
    });
    dbMock.course.findUnique.mockResolvedValue({
      id: "c-1",
      slug: "rescate-en-altura-2026",
      organizationId: "org-1",
      instructorId: "u-doc-owner",
    });
    txMock.blockSession.count.mockResolvedValueOnce(1);
    txMock.blockSession.create.mockResolvedValueOnce({ id: "s-2" });

    await addSession(EDITOR_SESSION, "m-1", "Práctica de nudos");
    expect(txMock.lesson.updateMany).not.toHaveBeenCalled();
    expect(txMock.assessment.updateMany).not.toHaveBeenCalled();
  });

  it("renameSession actualiza el título normalizado y rechaza títulos muy cortos", async () => {
    dbMock.blockSession.findUnique.mockResolvedValue({
      id: "s-1",
      moduleId: "m-1",
      order: 1,
      title: "Antes",
    });

    await renameSession(EDITOR_SESSION, "s-1", "  Nudos   avanzados  ");
    expect(dbMock.blockSession.update).toHaveBeenCalledWith({
      where: { id: "s-1" },
      data: { title: "Nudos avanzados" },
    });

    await expect(renameSession(EDITOR_SESSION, "s-1", "ab")).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it("deleteSession pasa los ítems a la anterior, si no a la siguiente, si no a null, y reordena", async () => {
    // Caso 1: eliminar la 2da sesión -> ítems pasan a s-1 y reordena [s-1, s-3] -> 1, 2
    dbMock.blockSession.findUnique.mockResolvedValueOnce({
      id: "s-2",
      moduleId: "m-1",
      order: 2,
      title: "Sesión 2",
    });
    txMock.blockSession.findMany.mockResolvedValueOnce([
      { id: "s-1" },
      { id: "s-2" },
      { id: "s-3" },
    ]);

    await deleteSession(EDITOR_SESSION, "s-2");
    expect(txMock.lesson.updateMany).toHaveBeenCalledWith({
      where: { sessionId: "s-2" },
      data: { sessionId: "s-1" },
    });
    expect(txMock.assessment.updateMany).toHaveBeenCalledWith({
      where: { sessionId: "s-2" },
      data: { sessionId: "s-1" },
    });
    expect(txMock.blockSession.delete).toHaveBeenCalledWith({ where: { id: "s-2" } });
    expect(txMock.blockSession.update.mock.calls).toEqual([
      [{ where: { id: "s-1" }, data: { order: 1 } }],
      [{ where: { id: "s-3" }, data: { order: 2 } }],
    ]);

    // Caso 2: eliminar la 1ra sesión -> ítems pasan a la siguiente (s-2)
    txMock.lesson.updateMany.mockClear();
    txMock.blockSession.update.mockClear();
    dbMock.blockSession.findUnique.mockResolvedValueOnce({
      id: "s-1",
      moduleId: "m-1",
      order: 1,
      title: "Sesión 1",
    });
    txMock.blockSession.findMany.mockResolvedValueOnce([{ id: "s-1" }, { id: "s-2" }]);

    await deleteSession(EDITOR_SESSION, "s-1");
    expect(txMock.lesson.updateMany).toHaveBeenCalledWith({
      where: { sessionId: "s-1" },
      data: { sessionId: "s-2" },
    });
    expect(txMock.blockSession.update).toHaveBeenCalledWith({
      where: { id: "s-2" },
      data: { order: 1 },
    });

    // Caso 3: eliminar la única sesión -> ítems pasan a null
    txMock.lesson.updateMany.mockClear();
    dbMock.blockSession.findUnique.mockResolvedValueOnce({
      id: "s-only",
      moduleId: "m-1",
      order: 1,
      title: "Única",
    });
    txMock.blockSession.findMany.mockResolvedValueOnce([{ id: "s-only" }]);

    await deleteSession(EDITOR_SESSION, "s-only");
    expect(txMock.lesson.updateMany).toHaveBeenCalledWith({
      where: { sessionId: "s-only" },
      data: { sessionId: null },
    });
  });

  it("moveToSession mueve dentro del bloque y rechaza ítems de otro bloque o curso", async () => {
    dbMock.blockSession.findUnique.mockResolvedValue({
      id: "s-2",
      moduleId: "m-1",
      order: 2,
      title: "Sesión 2",
    });

    dbMock.lesson.updateMany.mockResolvedValueOnce({ count: 1 });
    await moveToSession(EDITOR_SESSION, { kind: "lesson", id: "l-1" }, "s-2");
    expect(dbMock.lesson.updateMany).toHaveBeenCalledWith({
      where: { id: "l-1", moduleId: "m-1" },
      data: { sessionId: "s-2" },
    });

    // Ítem de otro bloque u otro curso -> count 0 -> 400
    dbMock.lesson.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      moveToSession(EDITOR_SESSION, { kind: "lesson", id: "l-otro-bloque" }, "s-2"),
    ).rejects.toMatchObject({ statusCode: 400 });

    dbMock.assessment.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      moveToSession(EDITOR_SESSION, { kind: "assessment", id: "a-otro-curso" }, "s-2"),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("permisos: un docente sin permisos de edición (solo lectura) recibe 403", async () => {
    dbMock.blockSession.findUnique.mockResolvedValue({
      id: "s-1",
      moduleId: "m-1",
      order: 1,
      title: "Sesión 1",
    });

    await expect(addSession(READONLY_SESSION, "m-1", "Nueva")).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(renameSession(READONLY_SESSION, "s-1", "Cambio")).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(deleteSession(READONLY_SESSION, "s-1")).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(
      moveToSession(READONLY_SESSION, { kind: "lesson", id: "l-1" }, "s-1"),
    ).rejects.toMatchObject({
      statusCode: 403,
    });
  });
});
