import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const db = {
  auditLog: { create: vi.fn() },
  course: { findUnique: vi.fn(), update: vi.fn() },
  module: { findUnique: vi.fn(), delete: vi.fn() },
  lesson: { findUnique: vi.fn(), delete: vi.fn() },
  assessment: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
};

vi.mock("@/server/db", () => ({ db, prisma: db }));
vi.mock("@/server/org-access", () => ({
  requireOrgRole: vi.fn(async () => ({
    user: { id: "u-admin", email: "admin@avala.pe", name: "Admin" },
    organizationId: "org-1",
    role: "OWNER",
  })),
}));
vi.mock("@/server/log", () => ({
  log: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

const { recordAudit, recordAuditSafe } = await import("../server/audit");
const { log } = await import("../server/log");
const { deleteBlock, deleteAssessment, saveExamSettings, setCertificateRule, toggleTaskRequired } =
  await import("../server/services/course-builder.service");
const { deleteLessonFromModule } = await import("../server/services/course-management.service");

const session = { user: { id: "u-admin", email: "admin@avala.pe", name: "Admin" } } as never;

beforeEach(() => {
  vi.clearAllMocks();
  db.course.findUnique.mockResolvedValue({
    id: "c-1",
    slug: "altura",
    organizationId: "org-1",
    instructorId: "u-admin",
  });
});

describe("Auditoría central (server/audit.ts)", () => {
  it("recordAudit escribe forma uniforme, limpia undefined y serializa fechas", async () => {
    const when = new Date("2026-12-09T18:00:00.000Z");
    await recordAudit({
      actorId: "u-1",
      action: "TEST_ACTION",
      target: { type: "Course", id: "c-1" },
      organizationId: "org-1",
      metadata: { keep: 1, drop: undefined, at: when },
    });

    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: "u-1",
        action: "TEST_ACTION",
        targetType: "Course",
        targetId: "c-1",
        organizationId: "org-1",
        metadata: { keep: 1, at: "2026-12-09T18:00:00.000Z" },
      },
    });
  });

  it("recordAudit acepta cliente de transacción y pone organizationId null si falta", async () => {
    const tx = { auditLog: { create: vi.fn() } };
    await recordAudit(
      { actorId: "u-1", action: "CHANGE_PASSWORD", target: { type: "User", id: "u-1" } },
      tx as never,
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: "u-1",
        action: "CHANGE_PASSWORD",
        targetType: "User",
        targetId: "u-1",
        organizationId: null,
        metadata: undefined,
      },
    });
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

  it("recordAuditSafe no lanza si falla la BD y registra el error en el log", async () => {
    db.auditLog.create.mockRejectedValueOnce(new Error("boom"));
    await expect(
      recordAuditSafe({
        actorId: "u-1",
        action: "REVOKE_SESSION",
        target: { type: "Session", id: "s-1" },
      }),
    ).resolves.toBeUndefined();
    expect(log.error).toHaveBeenCalledWith(
      "auditoría",
      "No se pudo registrar REVOKE_SESSION",
      expect.any(Error),
      { target: "Session:s-1", actorId: "u-1" },
    );
  });
});

describe("Auditoría de acciones sensibles del curso", () => {
  it("audita deleteBlock con organizationId y título del bloque", async () => {
    db.module.findUnique.mockResolvedValue({
      id: "m-1",
      courseId: "c-1",
      order: 1,
      title: "Semana 1",
    });

    await deleteBlock(session, "m-1");

    expect(db.module.delete).toHaveBeenCalledWith({ where: { id: "m-1" } });
    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: "u-admin",
        action: "DELETE_MODULE",
        targetType: "Module",
        targetId: "m-1",
        organizationId: "org-1",
        metadata: { courseId: "c-1", title: "Semana 1" },
      }),
    });
  });

  it("audita deleteLessonFromModule con organizationId", async () => {
    db.lesson.findUnique.mockResolvedValue({
      id: "l-1",
      moduleId: "m-1",
      title: "Video 1",
      kind: "VIDEO",
      module: {
        courseId: "c-1",
        course: { instructorId: "u-admin", organizationId: "org-1" },
      },
    });

    await deleteLessonFromModule(session, "l-1");

    expect(db.lesson.delete).toHaveBeenCalledWith({ where: { id: "l-1" } });
    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: "u-admin",
        action: "DELETE_LESSON",
        targetType: "Lesson",
        targetId: "l-1",
        organizationId: "org-1",
        metadata: { courseId: "c-1", moduleId: "m-1", title: "Video 1", kind: "VIDEO" },
      }),
    });
  });

  it("audita saveExamSettings al crear o actualizar el examen final", async () => {
    db.assessment.findFirst.mockResolvedValue(null);
    db.assessment.create.mockResolvedValue({ id: "ex-1" });

    await saveExamSettings(session, "c-1", { passingScore: 15, maxAttempts: 2, timeLimitMin: 45 });

    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: "u-admin",
        action: "UPDATE_EXAM_SETTINGS",
        targetType: "Assessment",
        targetId: "ex-1",
        organizationId: "org-1",
        metadata: expect.objectContaining({
          courseId: "c-1",
          created: true,
          passingScore: 15,
          maxAttempts: 2,
          timeLimitMin: 45,
        }),
      }),
    });
  });

  it("audita deleteAssessment y toggleTaskRequired", async () => {
    db.assessment.findUnique.mockResolvedValueOnce({
      id: "a-1",
      courseId: "c-1",
      title: "Tarea 1",
      kind: "TASK",
      _count: { submissions: 0 },
    });
    await deleteAssessment(session, "a-1");
    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "DELETE_ASSESSMENT",
        targetType: "Assessment",
        targetId: "a-1",
        organizationId: "org-1",
        metadata: { courseId: "c-1", title: "Tarea 1", kind: "TASK" },
      }),
    });

    db.assessment.findUnique.mockResolvedValueOnce({
      id: "a-2",
      courseId: "c-1",
      title: "Tarea 2",
      required: true,
    });
    await toggleTaskRequired(session, "a-2");
    expect(db.auditLog.create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({
        action: "TOGGLE_ASSESSMENT_REQUIRED",
        targetType: "Assessment",
        targetId: "a-2",
        organizationId: "org-1",
        metadata: { courseId: "c-1", title: "Tarea 2", required: false },
      }),
    });
  });

  it("audita setCertificateRule con la nueva regla completa", async () => {
    await setCertificateRule(session, "c-1", {
      lessons: true,
      quizzes: false,
      tasks: true,
      exam: true,
    });

    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: "u-admin",
        action: "UPDATE_CERTIFICATE_RULE",
        targetType: "Course",
        targetId: "c-1",
        organizationId: "org-1",
        metadata: { lessons: true, quizzes: false, tasks: true, exam: true },
      }),
    });
  });
});
