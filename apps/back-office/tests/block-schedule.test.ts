import { describe, expect, it } from "vitest";
import { blockWindows, currentBlockIndex, progressLabel } from "../lib/block-schedule";

const START = new Date("2026-01-05T00:00:00-05:00");
const DAY = 86_400_000;

describe("block-schedule · blockWindows", () => {
  it("por semana (WEEK) abre cada 7 días exactos e ignora endsAt", () => {
    const windows = blockWindows({
      label: "WEEK",
      count: 3,
      startsAt: START,
      endsAt: new Date(START.getTime() + 90 * DAY),
    });

    expect(windows).toHaveLength(3);
    expect(windows[0]!.opensAt.getTime()).toBe(START.getTime());
    expect(windows[0]!.closesAt.getTime()).toBe(START.getTime() + 7 * DAY - 1);
    expect(windows[1]!.opensAt.getTime()).toBe(START.getTime() + 7 * DAY);
    expect(windows[2]!.opensAt.getTime()).toBe(START.getTime() + 14 * DAY);
  });

  it("por unidad (UNIT) y módulo (MODULE) reparte el rango inicio → fin en partes iguales", () => {
    const endsAt = new Date(START.getTime() + 20 * DAY);

    for (const label of ["UNIT", "MODULE"] as const) {
      const windows = blockWindows({ label, count: 4, startsAt: START, endsAt });
      expect(windows).toHaveLength(4);
      // 20 días / 4 = 5 días por bloque
      expect(windows[0]!.opensAt.getTime()).toBe(START.getTime());
      expect(windows[1]!.opensAt.getTime()).toBe(START.getTime() + 5 * DAY);
      expect(windows[2]!.opensAt.getTime()).toBe(START.getTime() + 10 * DAY);
      expect(windows[3]!.opensAt.getTime()).toBe(START.getTime() + 15 * DAY);
      expect(windows[3]!.closesAt.getTime()).toBe(endsAt.getTime() - 1);
    }
  });

  it("para UNIT/MODULE sin fecha fin (o fin <= inicio) usa una semana por bloque", () => {
    const noEnd = blockWindows({ label: "UNIT", count: 2, startsAt: START, endsAt: null });
    expect(noEnd[1]!.opensAt.getTime() - noEnd[0]!.opensAt.getTime()).toBe(7 * DAY);

    const badEnd = blockWindows({
      label: "MODULE",
      count: 2,
      startsAt: START,
      endsAt: new Date(START.getTime() - DAY),
    });
    expect(badEnd[1]!.opensAt.getTime() - badEnd[0]!.opensAt.getTime()).toBe(7 * DAY);
  });

  it("devuelve vacío si count <= 0", () => {
    expect(blockWindows({ label: "WEEK", count: 0, startsAt: START })).toEqual([]);
    expect(blockWindows({ label: "MODULE", count: -1, startsAt: START })).toEqual([]);
  });
});

describe("block-schedule · currentBlockIndex y progressLabel", () => {
  const windows = blockWindows({ label: "MODULE", count: 3, startsAt: START });
  const fmt = (d: Date) => d.toISOString().slice(0, 10);

  it("identifica antes del inicio, bloque en curso y terminado", () => {
    expect(currentBlockIndex([], START)).toBe(-1);
    expect(currentBlockIndex(windows, new Date(START.getTime() - 1000))).toBe(-1);
    expect(currentBlockIndex(windows, START)).toBe(0);
    expect(currentBlockIndex(windows, new Date(START.getTime() + 8 * DAY))).toBe(1);
    expect(currentBlockIndex(windows, new Date(START.getTime() + 25 * DAY))).toBe(3);

    expect(progressLabel({ label: "MODULE", windows: [], at: START, formatDate: fmt })).toBe(
      "sin bloques",
    );
    expect(
      progressLabel({
        label: "MODULE",
        windows,
        at: new Date(START.getTime() - DAY),
        formatDate: fmt,
      }),
    ).toBe("empieza el 2026-01-05");
    expect(
      progressLabel({
        label: "MODULE",
        windows,
        at: new Date(START.getTime() + 8 * DAY),
        formatDate: fmt,
      }),
    ).toBe("módulo 2 de 3");
    expect(
      progressLabel({
        label: "MODULE",
        windows,
        at: new Date(START.getTime() + 30 * DAY),
        formatDate: fmt,
      }),
    ).toBe("terminó");
  });
});
