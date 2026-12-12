/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/db", () => {
  const db = {
    enrollment: { findFirst: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    course: { findUnique: vi.fn() },
    lesson: { findFirst: vi.fn() },
    ticket: { findFirst: vi.fn(), create: vi.fn() },
  };
  return { db, prisma: db };
});

import { db } from "../server/db";
import {
  askQuestion,
  buildCourse,
  getCourseAula,
  reportResource,
} from "../server/services/student-aula.service";

const session = { user: { id: "u1", name: "Rosa Quispe", email: "rosa@example.com" } } as any;
const START = new Date("2026-01-05T09:00:00-05:00");

function enrollment(over: Partial<any> = {}): any {
  return {
    id: "e1",
    status: "ACTIVE",
    accessToken: "tok",
    observedReason: null,
    reservedUntil: null,
    lastAccessAt: new Date(),
    group: { name: "Grupo enero", scheduleLabel: "Sáb 9 a. m.", startsAt: START, endsAt: null },
    progress: [{ lessonId: "l1" }],
    submissions: [],
    certificate: null,
    course: {
      slug: "altura",
      title: "Trabajo en altura",
      summary: "",
      blockLabel: "WEEK",
      liveSessionUrl: null,
      certRequireLessons: true,
      certRequireQuizzes: true,
      certRequireTasks: true,
      certRequireExam: true,
      organization: {
        name: "Altura Segura",
        slug: "altura-segura",
        initials: null,
        accentColor: "#0a5",
        logoUrl: null,
      },
      instructor: { name: "Ing. Carlos Mendoza" },
      modules: [
        {
          id: "m1",
          title: "Marco normativo",
          sessions: [],
          lessons: [
            {
              id: "l1",
              title: "Video 1",
              kind: "VIDEO",
              url: "https://youtu.be/abc",
              description: null,
              startsAt: null,
              durationMin: 10,
              attachments: [],
              questions: [],
            },
            {
              id: "l2",
              title: "Norma G.050",
              kind: "DOCUMENT",
              url: "https://drive.google.com/file/d/X/view",
              description: null,
              startsAt: null,
              durationMin: 0,
              attachments: [],
              questions: [],
            },
            {
              id: "live1",
              title: "Clase 1",
              kind: "LIVE",
              url: "https://meet.google.com/abc",
              description: null,
              startsAt: new Date("2026-01-07T19:00:00-05:00"),
              durationMin: 90,
              attachments: [],
              questions: [],
            },
          ],
        },
        {
          id: "m2",
          title: "Equipos",
          sessions: [],
          lessons: [
            {
              id: "l3",
              title: "Arnés",
              kind: "VIDEO",
              url: "https://youtu.be/def",
              description: null,
              startsAt: null,
              durationMin: 8,
              attachments: [],
              questions: [],
            },
            {
              id: "live2",
              title: "Clase 2",
              kind: "LIVE",
              url: "https://meet.google.com/xyz",
              description: null,
              startsAt: new Date("2026-01-14T19:00:00-05:00"),
              durationMin: 90,
              attachments: [],
              questions: [],
            },
          ],
        },
      ],
      assessments: [
        {
          id: "a1",
          title: "Tarea 1",
          kind: "TASK",
          moduleId: "m1",
          required: true,
          passingScore: 14,
          dueDays: 6,
          description: null,
        },
        {
          id: "a2",
          title: "Tarea 2",
          kind: "TASK",
          moduleId: "m2",
          required: true,
          passingScore: 14,
          dueDays: 6,
          description: null,
        },
      ],
    },
    ...over,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("Plan 005 · aula del curso desde la matrícula", () => {
  it("en la semana 1, el bloque 2 está cerrado y no expone enlaces", () => {
    const c = buildCourse(enrollment(), new Date("2026-01-07T10:00:00-05:00"));
    expect(c.blocks.map((b) => b.state)).toEqual(["current", "upcoming"]);
    expect(c.blocks[1].resources).toEqual([]);
    expect(c.lives.find((l) => l.id === "live2")?.url).toBeNull();
    expect(c.where).toBe("semana 1 de 2");
  });

  it("las clases en vivo no cuentan como recursos para el avance", () => {
    const c = buildCourse(enrollment(), new Date("2026-01-07T10:00:00-05:00"));
    expect(c.progress).toEqual({ reviewed: 1, total: 3, percent: 33 });
    expect(c.blocks[0].resources.map((r) => r.id)).toEqual(["l1", "l2"]);
  });

  it("Drive se incrusta y además permite avisar al docente", () => {
    const c = buildCourse(enrollment(), new Date("2026-01-07T10:00:00-05:00"));
    const drive = c.blocks[0].resources.find((r) => r.id === "l2")!;
    expect(drive.embed).toContain("/preview");
    expect(drive.mayBePrivate).toBe(true);
  });

  it("P3r: descripción enriquecida, material adjunto y preguntas de repaso", () => {
    const e = enrollment();
    const l1 = e.course.modules[0].lessons[0];
    Object.assign(l1, {
      description: "viejo",
      body: {
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Antes" }] },
          { type: "script", content: [] },
        ],
      },
      attachments: [{ id: "at1", title: "Guía", url: "https://drive.google.com/file/d/G/view" }],
      questions: [
        {
          id: "q1",
          kind: "TRUE_FALSE",
          prompt: "¿Anclaje en la cintura?",
          options: ["Verdadero", "Falso"],
          correct: 1,
          explanation: null,
        },
      ],
    });
    const r = buildCourse(e, new Date("2026-01-07T10:00:00-05:00")).blocks[0].resources[0];
    // El nodo desconocido se descarta; el texto plano viejo no reemplaza al documento.
    expect(r.body?.content).toEqual([
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Antes" }] },
    ]);
    expect(r.attachments).toEqual([
      {
        id: "at1",
        title: "Guía",
        url: "https://drive.google.com/file/d/G/view",
        provider: "Google Drive",
      },
    ]);
    expect(r.questions[0]).toMatchObject({ kind: "TRUE_FALSE", correct: 1 });
  });

  it("sin documento, la descripción de texto plano se muestra como párrafos", () => {
    const e = enrollment();
    Object.assign(e.course.modules[0].lessons[0], { description: "Línea 1\nLínea 2" });
    const r = buildCourse(e, new Date("2026-01-07T10:00:00-05:00")).blocks[0].resources[0];
    expect(r.body?.content).toHaveLength(2);
  });

  it("estados de tareas y lo que falta para el certificado", () => {
    const c = buildCourse(enrollment(), new Date("2026-01-07T10:00:00-05:00"));
    expect(c.assessments.map((a) => a.state)).toEqual(["todo", "locked"]);
    expect(c.certificate.missing).toEqual(["revisar 2 recursos", "Tarea 1", "Tarea 2"]);
  });

  it("la clase en vivo se puede unir 15 minutos antes", () => {
    const c = buildCourse(enrollment(), new Date("2026-01-07T18:50:00-05:00"));
    expect(c.lives[0].state).toBe("live");
  });

  it("sin grupo todo está abierto, a su ritmo", () => {
    const c = buildCourse(enrollment({ group: null }), new Date("2026-01-07T10:00:00-05:00"));
    expect(c.blocks.map((b) => b.state)).toEqual(["open", "open"]);
    expect(c.where).toBe("a tu ritmo");
  });

  it("matrícula observada muestra el estado, no el aula", async () => {
    (db.enrollment.findFirst as any).mockResolvedValue(
      enrollment({ status: "OBSERVED", observedReason: "Monto incompleto" }),
    );
    const res = await getCourseAula(session, "altura");
    expect(db.course.findUnique).not.toHaveBeenCalled();
    expect(res?.kind).toBe("pending");
    expect(res && "observedReason" in res && res.observedReason).toBe("Monto incompleto");
  });

  it("sin matrícula busca el curso para el aviso «no estás matriculado»", async () => {
    (db.enrollment.findFirst as any).mockResolvedValue(null);
    (db.course.findUnique as any).mockResolvedValue({
      title: "Trabajo en altura",
      organization: {
        name: "Altura Segura",
        slug: "altura-segura",
        initials: null,
        accentColor: "#0a5",
        logoUrl: null,
      },
    });
    const res = await getCourseAula(session, "altura");
    expect(res?.kind).toBe("not-enrolled");
  });
});

describe("Plan 005 · Ayuda", () => {
  it("la pregunta va a la organización del curso del alumno", async () => {
    (db.enrollment.findFirst as any).mockResolvedValue({
      course: { id: "c1", organizationId: "o1" },
    });
    (db.ticket.create as any).mockResolvedValue({ id: "t1" });
    await askQuestion(session, {
      courseSlug: "altura",
      topic: "PAYMENT",
      subject: "Mi pago",
      message: "Ya pagué por Yape ayer",
    });
    expect((db.ticket.create as any).mock.calls[0][0].data).toMatchObject({
      userId: "u1",
      organizationId: "o1",
      courseId: "c1",
      category: "PAYMENT",
    });
  });

  it("no puede preguntar sobre un curso donde no está matriculado", async () => {
    (db.enrollment.findFirst as any).mockResolvedValue(null);
    await expect(
      askQuestion(session, {
        courseSlug: "otro",
        topic: "CONTENT",
        subject: "Duda tema",
        message: "No entiendo el video 2",
      }),
    ).rejects.toThrow(/No estás matriculado/);
  });

  it("«Avisar al docente» crea una consulta de contenido y no se duplica", async () => {
    (db.lesson.findFirst as any).mockResolvedValue({
      title: "Norma G.050",
      url: "https://drive.google.com/file/d/X/view",
      module: { title: "Marco normativo", course: { id: "c1", organizationId: "o1" } },
    });
    (db.enrollment.findFirst as any).mockResolvedValue({ id: "e1" });
    (db.ticket.findFirst as any).mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "t9" });
    (db.ticket.create as any).mockResolvedValue({ id: "t9" });

    const first = await reportResource(session, { courseSlug: "altura", lessonId: "l2" });
    expect(first.duplicate).toBe(false);
    expect((db.ticket.create as any).mock.calls[0][0].data.category).toBe("CONTENT");

    const second = await reportResource(session, { courseSlug: "altura", lessonId: "l2" });
    expect(second.duplicate).toBe(true);
    expect(db.ticket.create).toHaveBeenCalledTimes(1);
  });

  it("sin matrícula activa no puede avisar", async () => {
    (db.lesson.findFirst as any).mockResolvedValue({
      title: "x",
      url: null,
      module: { title: "m", course: { id: "c1", organizationId: "o1" } },
    });
    (db.enrollment.findFirst as any).mockResolvedValue(null);
    await expect(reportResource(session, { courseSlug: "altura", lessonId: "l2" })).rejects.toThrow(
      /acceso/,
    );
  });
});
