import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("@/server/certificate-qr", () => ({ printedVerifyUrl: (c: string) => `avala.pe/v/${c}` }));

const { finalGrade } = await import("../server/services/org-certificates.service");

const course = {
  assessments: [
    { id: "t1", kind: "TASK" as const, passingScore: 14 },
    { id: "t2", kind: "TASK" as const, passingScore: 14 },
    { id: "ex", kind: "EXAM" as const, passingScore: 14 },
  ],
};

describe("P8 · nota final del certificado", () => {
  it("usa la nota del examen aprobado si la hay", () => {
    expect(
      finalGrade({
        course,
        submissions: [
          { assessmentId: "t1", score: 20, status: "APPROVED" },
          { assessmentId: "ex", score: 16, status: "APPROVED" },
        ],
      }),
    ).toBe(16);
  });

  it("sin examen, promedia la mejor nota aprobada de cada evaluación", () => {
    expect(
      finalGrade({
        course,
        submissions: [
          { assessmentId: "t1", score: 15, status: "APPROVED" },
          { assessmentId: "t1", score: 18, status: "APPROVED" },
          { assessmentId: "t2", score: 10, status: "REJECTED" },
          { assessmentId: "t2", score: 16, status: "APPROVED" },
        ],
      }),
    ).toBe(17);
  });

  it("sin notas aprobadas no hay nota", () => {
    expect(
      finalGrade({ course, submissions: [{ assessmentId: "t1", score: 9, status: "REJECTED" }] }),
    ).toBeNull();
  });
});
