import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const db = {
  lesson: { findUnique: vi.fn(), update: vi.fn((a) => ({ op: "lesson.update", ...a })) },
  module: { findUnique: vi.fn() },
  course: { findUnique: vi.fn() },
  lessonAttachment: {
    deleteMany: vi.fn(() => "att.delete"),
    createMany: vi.fn((a) => ({ op: "att.create", ...a })),
  },
  reviewQuestion: {
    deleteMany: vi.fn(() => "q.delete"),
    createMany: vi.fn((a) => ({ op: "q.create", ...a })),
  },
  $transaction: vi.fn(async (ops: unknown[]) => ops),
};
vi.mock("@/server/db", () => ({ db }));
vi.mock("@/server/org-access", () => ({ requireOrgRole: vi.fn(async () => ({ role: "OWNER" })) }));
vi.mock("@/server/policies", async (orig) => ({
  ...(await orig<typeof import("@/server/policies")>()),
  requireAuth: () => {},
  assertCanEditCourse: () => ({ id: "u1" }),
}));

const { saveResource } = await import("../server/services/course-builder.service");

const session = { user: { id: "u1" } } as never;
const base = {
  title: "Arnés y línea de vida",
  kind: "VIDEO",
  url: "https://youtu.be/abc",
  body: null as unknown,
  attachments: [] as { title: string; url: string }[],
  questions: [] as Parameters<typeof saveResource>[2]["questions"],
};

beforeEach(() => {
  vi.clearAllMocks();
  db.lesson.findUnique.mockResolvedValue({ moduleId: "m1", kind: "VIDEO" });
  db.module.findUnique.mockResolvedValue({ id: "m1", courseId: "c1", order: 1 });
  db.course.findUnique.mockResolvedValue({
    id: "c1",
    slug: "curso",
    organizationId: "o1",
    instructorId: "u1",
  });
});

describe("P3r · guardar recurso", () => {
  it("limpia el documento, guarda su texto plano y fija las opciones de verdadero o falso", async () => {
    await saveResource(session, "l1", {
      ...base,
      body: {
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Antes" }] },
          { type: "iframe", attrs: { src: "https://malo" } },
          { type: "paragraph", content: [{ type: "text", text: "Mira el video." }] },
        ],
      },
      attachments: [{ title: " Guía ", url: "https://drive.google.com/file/d/G/view" }],
      questions: [{ kind: "TRUE_FALSE", prompt: "¿En la cintura?", options: ["x"], correct: 1 }],
    });
    const update = db.lesson.update.mock.calls[0]![0];
    expect(update.data.body.content).toHaveLength(2);
    expect(update.data.description).toBe("Antes\nMira el video.");
    expect(db.lessonAttachment.createMany.mock.calls[0]![0].data).toEqual([
      { title: "Guía", url: "https://drive.google.com/file/d/G/view", order: 1, lessonId: "l1" },
    ]);
    expect(db.reviewQuestion.createMany.mock.calls[0]![0].data[0]).toMatchObject({
      options: ["Verdadero", "Falso"],
      correct: 1,
      explanation: null,
    });
  });

  it("una pregunta de opción única necesita al menos dos opciones", async () => {
    await expect(
      saveResource(session, "l1", {
        ...base,
        questions: [{ kind: "SINGLE", prompt: "¿Primer paso?", options: ["Piernas"], correct: 0 }],
      }),
    ).rejects.toThrow("necesita de 2 a 6 opciones");
  });

  it("la respuesta correcta tiene que ser una de las opciones", async () => {
    await expect(
      saveResource(session, "l1", {
        ...base,
        questions: [{ kind: "SINGLE", prompt: "¿Primer paso?", options: ["A", "B"], correct: 2 }],
      }),
    ).rejects.toThrow("Marca la respuesta correcta");
  });

  it("rechaza adjuntos que no son enlaces web", async () => {
    await expect(
      saveResource(session, "l1", {
        ...base,
        attachments: [{ title: "Script", url: "javascript:alert(1)" }],
      }),
    ).rejects.toThrow("El enlace del adjunto 1 no es válido");
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("una clase en vivo sigue siendo clase en vivo aunque llegue otro tipo", async () => {
    db.lesson.findUnique.mockResolvedValue({ moduleId: "m1", kind: "LIVE" });
    await saveResource(session, "l1", { ...base, kind: "DOCUMENT" });
    expect(db.lesson.update.mock.calls[0]![0].data.kind).toBe("LIVE");
  });
});
