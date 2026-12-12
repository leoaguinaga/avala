import { describe, expect, it } from "vitest";
import {
  assessmentState,
  blockStates,
  canSubmit,
  certificateProgress,
  endOfLimaDayAfter,
  finalScore,
  missingSentence,
  taskDueAt,
} from "../lib/aula-rules";
import { dueLabel, relativeDay } from "../lib/aula-format";
import { blockWindows } from "../lib/block-schedule";
import { detectProvider, embedUrl, openHint } from "../lib/resource-links";

// Lunes 5 ene 2026, 9:00 en Lima
const START = new Date("2026-01-05T09:00:00-05:00");

describe("Plan 005 · bloques del grupo", () => {
  const windows = blockWindows({ label: "WEEK", count: 3, startsAt: START });

  it("marca pasado, actual y próximo según la fecha", () => {
    const at = new Date("2026-01-14T10:00:00-05:00"); // semana 2
    expect(blockStates(windows, at)).toEqual(["past", "current", "upcoming"]);
  });

  it("antes del inicio todo está cerrado", () => {
    expect(blockStates(windows, new Date("2026-01-01T10:00:00-05:00"))).toEqual([
      "upcoming",
      "upcoming",
      "upcoming",
    ]);
  });

  it("sin grupo (ventana nula) todo está abierto", () => {
    expect(blockStates([null, null], START)).toEqual(["open", "open"]);
  });
});

describe("Plan 005 · plazos", () => {
  it("el plazo es el fin del día en Lima, N días después de abrir el bloque", () => {
    const due = taskDueAt(START, 6)!;
    expect(due.toISOString()).toBe(new Date("2026-01-11T23:59:59-05:00").toISOString());
  });

  it("no cambia de día por la hora UTC", () => {
    // 23:30 en Lima ya es el día siguiente en UTC
    const late = new Date("2026-01-05T23:30:00-05:00");
    expect(endOfLimaDayAfter(late, 0).toISOString()).toBe(
      new Date("2026-01-05T23:59:59-05:00").toISOString(),
    );
  });

  it("sin bloque con fecha o sin plazo no hay fecha", () => {
    expect(taskDueAt(null, 7)).toBeNull();
    expect(taskDueAt(START, null)).toBeNull();
  });

  it("textos de plazo", () => {
    const now = new Date("2026-01-08T10:00:00-05:00");
    expect(dueLabel(new Date("2026-01-08T23:59:59-05:00"), now)).toBe("Vence hoy");
    expect(dueLabel(new Date("2026-01-09T23:59:59-05:00"), now)).toBe("Vence mañana");
    expect(dueLabel(new Date("2026-01-07T23:59:59-05:00"), now)).toBe("Venció ayer");
    expect(dueLabel(new Date("2026-01-15T23:59:59-05:00"), now)).toBe("Vence el jue 15 ene");
    expect(dueLabel(null, now)).toBe("Sin plazo");
    expect(relativeDay(new Date("2026-01-08T00:30:00-05:00"), now)).toBe("hoy");
  });
});

describe("Plan 005 · estado de una evaluación", () => {
  const now = new Date("2026-01-08T10:00:00-05:00");
  const base = {
    kind: "TASK" as const,
    blockOpen: true,
    dueAt: null,
    passingScore: 14,
    submission: null,
    now,
  };

  it("tarea sin entrega: por entregar, fuera de plazo o bloqueada", () => {
    expect(assessmentState(base)).toBe("todo");
    expect(assessmentState({ ...base, dueAt: new Date("2026-01-07T23:59:59-05:00") })).toBe(
      "overdue",
    );
    expect(assessmentState({ ...base, blockOpen: false })).toBe("locked");
  });

  it("con entrega: en revisión, aprobada u observada", () => {
    expect(assessmentState({ ...base, submission: { status: "PENDING", score: null } })).toBe(
      "submitted",
    );
    expect(assessmentState({ ...base, submission: { status: "PENDING", score: 15 } })).toBe(
      "approved",
    );
    expect(assessmentState({ ...base, submission: { status: "REJECTED", score: 11 } })).toBe(
      "observed",
    );
    expect(assessmentState({ ...base, submission: { status: "REJECTED", score: null } })).toBe(
      "observed",
    );
  });

  it("quiz y examen sin banco de preguntas no se pueden rendir", () => {
    expect(assessmentState({ ...base, kind: "QUIZ" })).toBe("unavailable");
    expect(assessmentState({ ...base, kind: "EXAM", blockOpen: false })).toBe("locked");
  });

  it("solo se entregan tareas abiertas y no aprobadas", () => {
    expect(canSubmit("todo", "TASK")).toBe(true);
    expect(canSubmit("overdue", "TASK")).toBe(true);
    expect(canSubmit("observed", "TASK")).toBe(true);
    expect(canSubmit("submitted", "TASK")).toBe(true); // reemplaza su entrega
    expect(canSubmit("approved", "TASK")).toBe(false);
    expect(canSubmit("locked", "TASK")).toBe(false);
    expect(canSubmit("unavailable", "QUIZ")).toBe(false);
  });
});

describe("Plan 005 · requisitos del certificado", () => {
  const rule = { lessons: true, quizzes: true, tasks: true, exam: true };
  const tasks = [
    { id: "t1", title: "Tarea 1", kind: "TASK" as const, required: true, approved: true },
    { id: "t2", title: "Tarea 2", kind: "TASK" as const, required: true, approved: false },
    { id: "t3", title: "Tarea opcional", kind: "TASK" as const, required: false, approved: false },
  ];

  it("lista lo que falta: recursos y tareas obligatorias", () => {
    const p = certificateProgress({
      rule,
      lessons: { total: 10, reviewed: 7 },
      assessments: tasks,
    });
    expect(p.met).toBe(false);
    expect(p.missing).toEqual(["revisar 3 recursos", "Tarea 2"]);
    expect(p.items.map((i) => i.key)).toEqual(["lessons", "tasks"]);
    expect(missingSentence(p.missing)).toBe("revisar 3 recursos y Tarea 2");
  });

  it("si la organización no exige recursos, revisarlos no cuenta", () => {
    const p = certificateProgress({
      rule: { ...rule, lessons: false },
      lessons: { total: 10, reviewed: 0 },
      assessments: tasks.map((t) => ({ ...t, approved: t.required })),
    });
    expect(p.met).toBe(true);
    expect(p.missing).toEqual([]);
  });

  it("un requisito sin elementos (sin examen) no se exige", () => {
    const p = certificateProgress({ rule, lessons: { total: 0, reviewed: 0 }, assessments: [] });
    expect(p.items).toEqual([]);
    expect(p.met).toBe(true);
  });

  it("el examen sin aprobar bloquea el certificado, y si es opcional (rule.exam: false) no bloquea", () => {
    const assessments = [
      { id: "e", title: "Examen final", kind: "EXAM" as const, required: true, approved: false },
    ];
    const required = certificateProgress({
      rule,
      lessons: { total: 1, reviewed: 1 },
      assessments,
    });
    expect(required.met).toBe(false);
    expect(required.missing).toEqual(["Examen final"]);

    const optional = certificateProgress({
      rule: { ...rule, exam: false },
      lessons: { total: 1, reviewed: 1 },
      assessments,
    });
    expect(optional.met).toBe(true);
    expect(optional.items.map((i) => i.key)).toEqual(["lessons"]);
  });

  it("exige la nota final mínima cuando hay evaluaciones en la regla y la ignora si solo hay recursos", () => {
    const baseAssessments = [
      { id: "t1", title: "Tarea 1", kind: "TASK" as const, required: true, approved: true },
    ];

    const below = certificateProgress({
      rule: { lessons: false, quizzes: false, tasks: true, exam: false },
      lessons: { total: 5, reviewed: 0 },
      assessments: baseAssessments,
      grade: { min: 14, value: 12 },
    });
    expect(below.met).toBe(false);
    expect(below.missing).toEqual(["llegar a 14 de nota final"]);

    const noScoreYet = certificateProgress({
      rule: { lessons: false, quizzes: false, tasks: true, exam: false },
      lessons: { total: 5, reviewed: 0 },
      assessments: baseAssessments,
      grade: { min: 14, value: null },
    });
    expect(noScoreYet.met).toBe(false);
    expect(noScoreYet.items.find((i) => i.key === "grade")?.detail).toBe("Aún sin nota");

    const met = certificateProgress({
      rule: { lessons: false, quizzes: false, tasks: true, exam: false },
      lessons: { total: 5, reviewed: 0 },
      assessments: baseAssessments,
      grade: { min: 14, value: 14 },
    });
    expect(met.met).toBe(true);
    expect(met.items.find((i) => i.key === "grade")?.detail).toBe("14/20");

    // Si solo cuenta lessons (sin evaluaciones), no exige nota mínima
    const lessonsOnly = certificateProgress({
      rule: { lessons: true, quizzes: false, tasks: false, exam: false },
      lessons: { total: 2, reviewed: 2 },
      assessments: [],
      grade: { min: 14, value: null },
    });
    expect(lessonsOnly.met).toBe(true);
    expect(lessonsOnly.items.map((i) => i.key)).toEqual(["lessons"]);
  });

  it("finalScore usa la nota del examen aprobado o el promedio redondeado de las mejores aprobadas", () => {
    const assessments = [
      { id: "t1", kind: "TASK" as const, passingScore: 14 },
      { id: "q1", kind: "QUIZ" as const, passingScore: 14 },
      { id: "ex", kind: "EXAM" as const, passingScore: 14 },
    ];

    // Sin entregas aprobadas con nota -> null
    expect(
      finalScore(assessments, [
        { assessmentId: "t1", score: 11, status: "REJECTED" },
        { assessmentId: "q1", score: null, status: "APPROVED" },
      ]),
    ).toBeNull();

    // Sin examen aprobado -> promedio redondeado de la mejor nota por evaluación aprobada
    expect(
      finalScore(assessments, [
        { assessmentId: "t1", score: 14, status: "APPROVED" },
        { assessmentId: "t1", score: 17, status: "APPROVED" },
        { assessmentId: "q1", score: 16, status: "APPROVED" },
      ]),
    ).toBe(17); // (17 + 16) / 2 = 16.5 -> 17

    // Con examen aprobado -> prevalece la mejor nota del examen
    expect(
      finalScore(assessments, [
        { assessmentId: "t1", score: 15, status: "APPROVED" },
        { assessmentId: "ex", score: 14, status: "APPROVED" },
        { assessmentId: "ex", score: 19, status: "APPROVED" },
      ]),
    ).toBe(19);
  });
});

describe("Plan 005 · recursos por enlace", () => {
  it("OneDrive abre en pestaña nueva", () => {
    const url = "https://1drv.ms/b/s!AbC123";
    expect(detectProvider(url)).toBe("onedrive");
    expect(embedUrl(url)).toBeNull();
    expect(openHint(url)).toBe("Abre en OneDrive");
    expect(detectProvider("https://empresa-my.sharepoint.com/:b:/g/personal/x")).toBe("onedrive");
  });

  it("YouTube y Drive se incrustan con el reproductor del proveedor", () => {
    expect(embedUrl("https://youtu.be/abc123")).toBe(
      "https://www.youtube-nocookie.com/embed/abc123",
    );
    expect(embedUrl("https://drive.google.com/file/d/XYZ/view")).toBe(
      "https://drive.google.com/file/d/XYZ/preview",
    );
  });
});
