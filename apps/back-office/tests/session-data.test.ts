import { describe, expect, it } from "vitest";
import { sessionPageData } from "../features/aula/session-data";
import type { AulaCourse } from "../features/aula/types";

function makeCourse(): AulaCourse {
  return {
    slug: "rescate-en-altura-2026",
    title: "Rescate en Altura",
    instructorName: "Carlos Mendoza",
    blockNoun: { one: "Semana", many: "Semanas" },
    blocks: [
      {
        id: "b1",
        index: 0,
        title: "Fundamentos",
        state: "past",
        opensAt: "2026-01-06T05:00:00.000Z",
        closesAt: "2026-01-12T04:59:59.000Z",
        resources: [
          {
            id: "r1",
            title: "Normativa",
            kind: "VIDEO",
            url: "https://youtu.be/1",
            description: null,
            body: null,
            reviewed: true,
            attachments: [],
            questions: [],
          },
        ],
      },
      {
        id: "b2",
        index: 1,
        title: "Técnicas de anclaje",
        state: "current",
        opensAt: "2026-01-13T05:00:00.000Z",
        closesAt: "2026-01-17T23:59:59.000Z",
        resources: [
          {
            id: "r2",
            title: "Arnés y anclajes",
            kind: "VIDEO",
            url: "https://youtu.be/2",
            description: null,
            body: null,
            reviewed: false,
            attachments: [],
            questions: [],
          },
          {
            id: "r3",
            title: "Nudos básicos",
            kind: "DOCUMENT",
            url: "https://drive.google.com/file/d/1/view",
            description: null,
            body: null,
            reviewed: false,
            attachments: [],
            questions: [],
          },
        ],
      },
      {
        id: "b3",
        index: 2,
        title: "Rescate asistido",
        state: "upcoming",
        opensAt: "2026-01-20T05:00:00.000Z",
        closesAt: "2026-01-26T04:59:59.000Z",
        resources: [],
      },
    ],
    sessions: [
      {
        n: 1,
        id: "bloque:b1",
        title: "Fundamentos",
        implicit: true,
        blockId: "b1",
        blockIndex: 0,
        indexInBlock: 0,
        countInBlock: 1,
        state: "past",
        lessonIds: ["r1"],
        assessmentIds: [],
        liveIds: [],
      },
      {
        n: 2,
        id: "s-2a",
        title: "Equipos y anclajes",
        implicit: false,
        blockId: "b2",
        blockIndex: 1,
        indexInBlock: 0,
        countInBlock: 2,
        state: "current",
        lessonIds: ["r2"],
        assessmentIds: ["a-task", "a-quiz"],
        liveIds: ["live-1"],
      },
      {
        n: 3,
        id: "s-2b",
        title: "Práctica guiada de nudos",
        implicit: false,
        blockId: "b2",
        blockIndex: 1,
        indexInBlock: 1,
        countInBlock: 2,
        state: "current",
        lessonIds: ["r3"],
        assessmentIds: [],
        liveIds: [],
      },
      {
        n: 4,
        id: "bloque:b3",
        title: "Rescate asistido",
        implicit: true,
        blockId: "b3",
        blockIndex: 2,
        indexInBlock: 0,
        countInBlock: 1,
        state: "upcoming",
        lessonIds: [],
        assessmentIds: [],
        liveIds: [],
      },
      {
        n: 5,
        id: "s-4a",
        title: "Simulacro 1",
        implicit: false,
        blockId: "b3",
        blockIndex: 2,
        indexInBlock: 0,
        countInBlock: 2,
        state: "upcoming",
        lessonIds: [],
        assessmentIds: [],
        liveIds: [],
      },
      {
        n: 6,
        id: "s-4b",
        title: "Simulacro 2",
        implicit: false,
        blockId: "b3",
        blockIndex: 2,
        indexInBlock: 1,
        countInBlock: 2,
        state: "upcoming",
        lessonIds: [],
        assessmentIds: [],
        liveIds: [],
      },
    ],
    lives: [
      {
        id: "live-1",
        title: "Clase en vivo Semana 2",
        startsAt: "2026-01-15T24:00:00.000Z",
        durationMin: 90,
        url: "https://meet.google.com/abc-defg-hij",
        blockIndex: 1,
      },
    ],
    assessments: [
      {
        id: "a-task",
        title: "Tarea de anclajes",
        kind: "TASK",
        required: true,
        passingScore: 14,
        description: null,
        state: "todo",
        dueAt: null,
        canSubmit: true,
        submission: null,
        blockIndex: 1,
      },
      {
        id: "a-quiz",
        title: "Quiz de equipos",
        kind: "QUIZ",
        required: true,
        passingScore: 14,
        description: null,
        state: "unavailable",
        dueAt: null,
        canSubmit: false,
        submission: null,
        blockIndex: 1,
      },
    ],
  } as unknown as AulaCourse;
}

describe("session-data · sessionPageData", () => {
  it("arma el eyebrow con bloque, rango de fechas y sesión n de total, y separa materiales, clases, tareas y quizzes", () => {
    const data = sessionPageData(makeCourse(), 2)!;
    expect(data).not.toBeNull();
    expect(data.blockLabel).toBe("Semana 2");
    expect(data.eyebrow).toBe("Semana 2 · 13 al 17 ene · sesión 2 de 6");
    expect(data.locked).toBe(false);
    expect(data.materials.map((m) => m.id)).toEqual(["r2"]);
    expect(data.lives.map((l) => l.id)).toEqual(["live-1"]);
    expect(data.tasks.map((t) => t.id)).toEqual(["a-task"]);
    expect(data.quizzes.map((q) => q.id)).toEqual(["a-quiz"]);
    expect(data.prev).toEqual({
      n: 1,
      label: "Semana 1",
      opensAt: "2026-01-06T05:00:00.000Z",
      locked: false,
    });
    expect(data.next).toEqual({
      n: 3,
      label: "Sesión 3",
      opensAt: "2026-01-13T05:00:00.000Z",
      locked: false,
    });
  });

  it("marca el vecino siguiente como bloqueado si su bloque aún no abre (upcoming)", () => {
    const data = sessionPageData(makeCourse(), 3)!;
    expect(data.prev).toMatchObject({ n: 2, label: "Sesión 2", locked: false });
    expect(data.next).toEqual({
      n: 4,
      label: "Semana 3",
      opensAt: "2026-01-20T05:00:00.000Z",
      locked: true,
    });

    // Sesión 1 no tiene anterior; sesión 6 no tiene siguiente
    expect(sessionPageData(makeCourse(), 1)!.prev).toBeNull();
    expect(sessionPageData(makeCourse(), 6)!.next).toBeNull();
  });

  it("devuelve null cuando n está fuera de rango", () => {
    const course = makeCourse();
    expect(sessionPageData(course, 0)).toBeNull();
    expect(sessionPageData(course, -1)).toBeNull();
    expect(sessionPageData(course, 999)).toBeNull();
  });
});
