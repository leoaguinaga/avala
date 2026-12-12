import { describe, expect, it } from "vitest";
import { courseReadiness, missingPhrase, type ReadinessInput } from "../lib/course-readiness";

const COMPLETE: ReadinessInput = {
  slug: "rescate-en-altura-2026",
  title: "Rescate en Altura",
  summary: "Formación práctica certificada en rescate vertical.",
  pricePen: 450,
  blockNoun: "semana",
  resourceCount: 4,
  assessmentCount: 2,
  groupCount: 1,
  hasExam: true,
  signedSigners: 1,
};

describe("course-readiness · courseReadiness y missingPhrase", () => {
  it("cuando todo está listo marca los 6 de 6 elementos como done y missingPhrase queda vacía", () => {
    const items = courseReadiness(COMPLETE);
    expect(items).toHaveLength(6);
    expect(items.filter((i) => i.done)).toHaveLength(6);
    expect(missingPhrase(items)).toBe("");
  });

  it("evalúa cada condición por separado con su href y conteo x de N listos", () => {
    const base = `/panel/cursos/${COMPLETE.slug}`;

    // 1. Información básica (sin resumen o sin título)
    const noInfo = courseReadiness({ ...COMPLETE, summary: "   " });
    expect(noInfo.filter((i) => i.done)).toHaveLength(5);
    expect(noInfo.find((i) => i.key === "info")).toMatchObject({
      done: false,
      href: `${base}/informacion`,
    });
    expect(missingPhrase(noInfo)).toBe("la descripción");

    // 2a. Precio faltante -> href a /informacion
    const noPrice = courseReadiness({ ...COMPLETE, pricePen: null });
    expect(noPrice.filter((i) => i.done)).toHaveLength(5);
    expect(noPrice.find((i) => i.key === "price")).toMatchObject({
      done: false,
      hint: "falta el precio",
      href: `${base}/informacion`,
    });

    // 2b. Precio definido pero sin evaluaciones -> href a /evaluaciones
    const noAssessments = courseReadiness({ ...COMPLETE, assessmentCount: 0 });
    expect(noAssessments.find((i) => i.key === "price")).toMatchObject({
      done: false,
      hint: "agrega una evaluación",
      href: `${base}/evaluaciones`,
    });

    // 3. Al menos un bloque con contenido
    const noBlocks = courseReadiness({ ...COMPLETE, blockNoun: "módulo", resourceCount: 0 });
    expect(noBlocks.find((i) => i.key === "blocks")).toMatchObject({
      done: false,
      label: "Al menos un módulo",
      href: `${base}/contenido`,
    });

    // 4. Grupo con fechas
    const noGroup = courseReadiness({ ...COMPLETE, groupCount: 0 });
    expect(noGroup.find((i) => i.key === "group")).toMatchObject({
      done: false,
      href: `${base}/grupos/nueva`,
    });

    // 5. Examen final
    const noExam = courseReadiness({ ...COMPLETE, hasExam: false });
    expect(noExam.find((i) => i.key === "exam")).toMatchObject({
      done: false,
      href: `${base}/evaluaciones`,
    });

    // 6. Firma del certificado
    const noSig = courseReadiness({ ...COMPLETE, signedSigners: 0 });
    expect(noSig.find((i) => i.key === "signature")).toMatchObject({
      done: false,
      href: `${base}/certificado`,
    });
  });

  it("construye missingPhrase con comas y conjunción «y» cuando faltan varias condiciones", () => {
    const items = courseReadiness({
      ...COMPLETE,
      groupCount: 0,
      hasExam: false,
      signedSigners: 0,
    });
    expect(items.filter((i) => i.done)).toHaveLength(3);
    expect(missingPhrase(items)).toBe(
      "un grupo con fechas, el examen final y la firma del certificado",
    );

    const twoMissing = courseReadiness({ ...COMPLETE, summary: null, resourceCount: 0 });
    expect(missingPhrase(twoMissing)).toBe("la descripción y contenido");
  });
});
