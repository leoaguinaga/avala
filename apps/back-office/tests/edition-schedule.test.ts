import { describe, expect, it } from "vitest";
import { blockWindows } from "../lib/block-schedule";
import {
  clock12,
  hmOf,
  limaDate,
  limaWeekday,
  nextMonday,
  plannedClasses,
  roomProvider,
  scheduleLabel,
  ymdOf,
} from "../lib/edition-schedule";

describe("edition-schedule · zona Lima (UTC-5) y utilidades", () => {
  it("convierte fechas en Lima sin desfase de día incluso a horas tardías (UTC día siguiente)", () => {
    const late = limaDate("2026-03-03", "22:30")!;
    expect(late.toISOString()).toBe("2026-03-04T03:30:00.000Z");
    expect(ymdOf(late)).toBe("2026-03-03");
    expect(hmOf(late)).toBe("22:30");
    expect(limaWeekday(late)).toBe(2); // martes 3 mar 2026
  });

  it("rechaza fechas u horas inválidas en limaDate", () => {
    expect(limaDate("2026-3-3")).toBeNull();
    expect(limaDate("2026-03-03", "9:00")).toBeNull();
    expect(limaDate("no-es-fecha")).toBeNull();
  });

  it("formatea hora 12h y rótulo de horario", () => {
    expect(clock12("00:05")).toBe("12:05 a. m.");
    expect(clock12("09:30")).toBe("9:30 a. m.");
    expect(clock12("12:00")).toBe("12:00 p. m.");
    expect(clock12("19:00")).toBe("7:00 p. m.");
    expect(scheduleLabel(4, "19:00")).toBe("jue 7:00 p. m.");
  });

  it("detecta proveedor de sala por enlace (Zoom, Meet, Teams)", () => {
    expect(roomProvider("https://us02web.zoom.us/j/123456")).toBe("Zoom");
    expect(roomProvider("https://zoom.us/j/999")).toBe("Zoom");
    expect(roomProvider("https://meet.google.com/abc-defg-hij")).toBe("Meet");
    expect(roomProvider("https://teams.microsoft.com/l/meetup-join/123")).toBe("Teams");
    expect(roomProvider("https://teams.live.com/meet/123")).toBe("Teams");
    expect(roomProvider("https://meet.jit.si/altura")).toBeNull();
    expect(roomProvider("no-es-url")).toBeNull();
    expect(roomProvider(null)).toBeNull();
  });

  it("nextMonday devuelve el próximo lunes en Lima", () => {
    // Domingo 11 ene 2026 23:00 Lima (lunes 04:00 UTC) -> lunes 12 ene 2026
    expect(nextMonday(new Date("2026-01-11T23:00:00-05:00"))).toBe("2026-01-12");
    // Lunes 12 ene 2026 -> lunes siguiente 19 ene 2026
    expect(nextMonday(new Date("2026-01-12T10:00:00-05:00"))).toBe("2026-01-19");
    // Miércoles 14 ene 2026 -> lunes 19 ene 2026
    expect(nextMonday(new Date("2026-01-14T15:00:00-05:00"))).toBe("2026-01-19");
  });
});

describe("edition-schedule · plannedClasses", () => {
  it("genera una clase recurrente por bloque en el día y hora indicados en Lima", () => {
    // Lunes 5 ene 2026 -> 3 semanas
    const windows = blockWindows({
      label: "WEEK",
      count: 3,
      startsAt: limaDate("2026-01-05")!,
    });

    const classes = plannedClasses(windows, { weekday: 4, time: "19:00", durationMin: 90 });
    expect(classes).toHaveLength(3);
    expect(
      classes.map((c) => ({
        blockIndex: c.blockIndex,
        ymd: ymdOf(c.startsAt),
        hm: hmOf(c.startsAt),
        wd: limaWeekday(c.startsAt),
      })),
    ).toEqual([
      { blockIndex: 0, ymd: "2026-01-08", hm: "19:00", wd: 4 },
      { blockIndex: 1, ymd: "2026-01-15", hm: "19:00", wd: 4 },
      { blockIndex: 2, ymd: "2026-01-22", hm: "19:00", wd: 4 },
    ]);
  });

  it("cruza fin de mes (feb→mar) y fin de año (dic→ene) sin perder día ni zona horaria", () => {
    // Lunes 23 feb 2026 (febrero tiene 28 días) -> 3 semanas
    const febWindows = blockWindows({
      label: "WEEK",
      count: 3,
      startsAt: limaDate("2026-02-23")!,
    });
    const febClasses = plannedClasses(febWindows, { weekday: 6, time: "21:30", durationMin: 60 });
    expect(febClasses.map((c) => `${ymdOf(c.startsAt)} ${hmOf(c.startsAt)}`)).toEqual([
      "2026-02-28 21:30",
      "2026-03-07 21:30",
      "2026-03-14 21:30",
    ]);

    // Lunes 28 dic 2026 -> cruza a enero 2027
    const yearWindows = blockWindows({
      label: "WEEK",
      count: 3,
      startsAt: limaDate("2026-12-28")!,
    });
    const yearClasses = plannedClasses(yearWindows, { weekday: 4, time: "20:00", durationMin: 90 });
    expect(yearClasses.map((c) => `${ymdOf(c.startsAt)} ${hmOf(c.startsAt)}`)).toEqual([
      "2026-12-31 20:00",
      "2027-01-07 20:00",
      "2027-01-14 20:00",
    ]);
  });

  it("omite bloques de menos de una semana que no contienen el día elegido y maneja bloques sin fechas", () => {
    expect(plannedClasses([], { weekday: 2, time: "19:00", durationMin: 60 })).toEqual([]);

    // 2 unidades de 3 días cada una: lun-mié y jue-sáb
    const shortWindows = blockWindows({
      label: "UNIT",
      count: 2,
      startsAt: limaDate("2026-01-05")!, // lunes
      endsAt: limaDate("2026-01-11")!, // domingo 00:00 -> 6 días / 2 = 3 días cada una
    });

    // Jueves (4) solo existe en el segundo bloque
    const classes = plannedClasses(shortWindows, { weekday: 4, time: "18:00", durationMin: 60 });
    expect(classes).toHaveLength(1);
    expect(classes[0]!.blockIndex).toBe(1);
    expect(ymdOf(classes[0]!.startsAt)).toBe("2026-01-08");
  });
});
