import { describe, expect, it } from "vitest";
import { buildSessions, sessionQuizUnlocked, type SessionBlockInput } from "../lib/aula-sessions";

describe("aula-sessions · buildSessions", () => {
  it("un bloque sin sesiones da una sesión implícita con id = bloque:{id} e implicit: true", () => {
    const blocks: SessionBlockInput[] = [
      {
        id: "m1",
        title: "Fundamentos",
        sessions: [],
        lessons: [
          { id: "l1", sessionId: null },
          { id: "l2", sessionId: "ghost" },
        ],
        assessments: [{ id: "a1", sessionId: null }],
        liveIds: ["live1"],
      },
    ];

    const res = buildSessions(blocks);
    expect(res).toEqual([
      {
        n: 1,
        id: "bloque:m1",
        title: "Fundamentos",
        implicit: true,
        blockId: "m1",
        blockIndex: 0,
        indexInBlock: 0,
        countInBlock: 1,
        lessonIds: ["l1", "l2"],
        assessmentIds: ["a1"],
        liveIds: ["live1"],
      },
    ]);
  });

  it("numera n de forma global empezando en 1 entre bloques y calcula indexInBlock / countInBlock", () => {
    const blocks: SessionBlockInput[] = [
      {
        id: "b1",
        title: "Semana 1",
        sessions: [],
        lessons: [{ id: "l1", sessionId: null }],
        assessments: [],
        liveIds: [],
      },
      {
        id: "b2",
        title: "Semana 2",
        sessions: [
          { id: "s1", title: "Equipos y anclajes" },
          { id: "s2", title: "Práctica guiada de nudos" },
        ],
        lessons: [
          { id: "l2", sessionId: "s1" },
          { id: "l3", sessionId: "s2" },
        ],
        assessments: [{ id: "a1", sessionId: "s2" }],
        liveIds: ["live2"],
      },
      {
        id: "b3",
        title: "Semana 3",
        sessions: [{ id: "s3", title: "Rescate asistido" }],
        lessons: [],
        assessments: [],
        liveIds: [],
      },
    ];

    const res = buildSessions(blocks);
    expect(
      res.map((s) => ({
        n: s.n,
        id: s.id,
        implicit: s.implicit,
        blockIndex: s.blockIndex,
        indexInBlock: s.indexInBlock,
        countInBlock: s.countInBlock,
      })),
    ).toEqual([
      { n: 1, id: "bloque:b1", implicit: true, blockIndex: 0, indexInBlock: 0, countInBlock: 1 },
      { n: 2, id: "s1", implicit: false, blockIndex: 1, indexInBlock: 0, countInBlock: 2 },
      { n: 3, id: "s2", implicit: false, blockIndex: 1, indexInBlock: 1, countInBlock: 2 },
      { n: 4, id: "s3", implicit: false, blockIndex: 2, indexInBlock: 0, countInBlock: 1 },
    ]);
  });

  it("asigna ítems sin sessionId o con sessionId inexistente a la última sesión del bloque", () => {
    const blocks: SessionBlockInput[] = [
      {
        id: "b1",
        title: "Semana 2",
        sessions: [
          { id: "s1", title: "Primera" },
          { id: "s2", title: "Segunda" },
          { id: "s3", title: "Tercera" },
        ],
        lessons: [
          { id: "l-s1", sessionId: "s1" },
          { id: "l-null", sessionId: null },
          { id: "l-missing", sessionId: "otra-borrada" },
        ],
        assessments: [
          { id: "a-s2", sessionId: "s2" },
          { id: "a-null", sessionId: null },
          { id: "a-missing", sessionId: "otro-bloque" },
        ],
        liveIds: [],
      },
    ];

    const res = buildSessions(blocks);
    expect(res[0]!.lessonIds).toEqual(["l-s1"]);
    expect(res[0]!.assessmentIds).toEqual([]);
    expect(res[1]!.lessonIds).toEqual([]);
    expect(res[1]!.assessmentIds).toEqual(["a-s2"]);
    expect(res[2]!.lessonIds).toEqual(["l-null", "l-missing"]);
    expect(res[2]!.assessmentIds).toEqual(["a-null", "a-missing"]);
  });

  it("coloca las clases en vivo del bloque en la primera sesión", () => {
    const blocks: SessionBlockInput[] = [
      {
        id: "b1",
        title: "Semana 2",
        sessions: [
          { id: "s1", title: "Primera" },
          { id: "s2", title: "Segunda" },
        ],
        lessons: [],
        assessments: [],
        liveIds: ["live-a", "live-b"],
      },
    ];

    const res = buildSessions(blocks);
    expect(res[0]!.liveIds).toEqual(["live-a", "live-b"]);
    expect(res[1]!.liveIds).toEqual([]);
  });

  it("respeta exactamente el orden dado de las sesiones", () => {
    const blocks: SessionBlockInput[] = [
      {
        id: "b1",
        title: "Bloque",
        sessions: [
          { id: "z", title: "Zeta" },
          { id: "a", title: "Alfa" },
          { id: "m", title: "Media" },
        ],
        lessons: [],
        assessments: [],
        liveIds: [],
      },
    ];

    const res = buildSessions(blocks);
    expect(res.map((s) => s.id)).toEqual(["z", "a", "m"]);
    expect(res.map((s) => s.title)).toEqual(["Zeta", "Alfa", "Media"]);
  });

  it("maneja lista vacía de bloques y bloques sin contenido", () => {
    expect(buildSessions([])).toEqual([]);

    const res = buildSessions([
      {
        id: "empty-implicit",
        title: "Vacío",
        sessions: [],
        lessons: [],
        assessments: [],
        liveIds: [],
      },
      {
        id: "empty-explicit",
        title: "Con sesiones vacías",
        sessions: [
          { id: "s1", title: "Sesión 1" },
          { id: "s2", title: "Sesión 2" },
        ],
        lessons: [],
        assessments: [],
        liveIds: [],
      },
    ]);

    expect(res).toHaveLength(3);
    expect(
      res.every(
        (s) => s.lessonIds.length === 0 && s.assessmentIds.length === 0 && s.liveIds.length === 0,
      ),
    ).toBe(true);
  });
});

describe("aula-sessions · sessionQuizUnlocked", () => {
  it("permanece cerrado si falta algún material por revisar", () => {
    expect(sessionQuizUnlocked([{ reviewed: true }, { reviewed: false }])).toBe(false);
    expect(sessionQuizUnlocked([{ reviewed: false }])).toBe(false);
  });

  it("se abre cuando todos los materiales están vistos", () => {
    expect(sessionQuizUnlocked([{ reviewed: true }, { reviewed: true }])).toBe(true);
  });

  it("está abierto en una sesión sin materiales", () => {
    expect(sessionQuizUnlocked([])).toBe(true);
  });
});
