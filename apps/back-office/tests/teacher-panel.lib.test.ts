import { describe, expect, it } from "vitest";
import { ago, lastSeen, longDayTitle, maskedDni, shortSeen } from "../lib/panel-format";
import { blockWindows, currentBlockIndex, progressLabel } from "../lib/block-schedule";
import { openHint, suggestTitle } from "../lib/resource-links";

// 23 nov 2026, 20:00 en Lima (UTC-5)
const NOW = new Date("2026-11-24T01:00:00Z");

describe("panel-format", () => {
  it("cabecera del día en Lima", () => {
    expect(longDayTitle(NOW)).toBe("Lunes 23 de noviembre");
  });

  it("tiempo relativo de entregas", () => {
    expect(ago(new Date(NOW.getTime() - 5 * 3600_000), NOW)).toBe("hace 5 h");
    expect(ago(new Date(NOW.getTime() - 26 * 3600_000), NOW)).toBe("hace 1 día");
    expect(ago(new Date(NOW.getTime() - 2 * 86_400_000), NOW)).toBe("hace 2 días");
    expect(ago(new Date(NOW.getTime() - 8 * 86_400_000), NOW)).toBe("hace 1 semana");
  });

  it("último acceso: hoy con hora, ayer, nunca", () => {
    expect(lastSeen(new Date("2026-11-24T00:14:00Z"), NOW)).toBe("hoy, 19:14");
    expect(lastSeen(new Date("2026-11-23T02:00:00Z"), NOW)).toBe("ayer");
    expect(lastSeen(null, NOW)).toBe("nunca entró");
    expect(shortSeen(new Date("2026-11-23T20:00:00Z"), NOW)).toBe("hoy");
  });

  it("DNI enmascarado", () => {
    expect(maskedDni("DNI", "45875821")).toBe("DNI ••••5821");
    expect(maskedDni("CE", "001234567")).toBe("CE ••••4567");
    expect(maskedDni(null, null)).toBe("Sin documento");
  });
});

describe("block-schedule", () => {
  const start = new Date("2026-01-06T05:00:00Z");

  it("semanas: un bloque cada 7 días", () => {
    const w = blockWindows({ label: "WEEK", count: 6, startsAt: start });
    expect(w).toHaveLength(6);
    expect(w[1].opensAt.toISOString()).toBe("2026-01-13T05:00:00.000Z");
  });

  it("unidades: reparte el rango del grupo", () => {
    const w = blockWindows({
      label: "UNIT",
      count: 2,
      startsAt: start,
      endsAt: new Date("2026-02-03T05:00:00Z"),
    });
    expect(w[1].opensAt.toISOString()).toBe("2026-01-20T05:00:00.000Z");
  });

  it("bloque actual y etiqueta de avance", () => {
    const w = blockWindows({ label: "WEEK", count: 6, startsAt: start });
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    expect(currentBlockIndex(w, new Date("2026-01-14T12:00:00Z"))).toBe(1);
    expect(
      progressLabel({
        label: "WEEK",
        windows: w,
        at: new Date("2026-01-14T12:00:00Z"),
        formatDate: fmt,
      }),
    ).toBe("semana 2 de 6");
    expect(
      progressLabel({
        label: "WEEK",
        windows: w,
        at: new Date("2026-01-01T12:00:00Z"),
        formatDate: fmt,
      }),
    ).toBe("empieza el 2026-01-06");
    expect(
      progressLabel({
        label: "WEEK",
        windows: w,
        at: new Date("2026-06-01T12:00:00Z"),
        formatDate: fmt,
      }),
    ).toBe("terminó");
  });
});

describe("resource-links (constructor)", () => {
  it("dónde se abre cada recurso", () => {
    expect(openHint("https://www.youtube.com/watch?v=abc123")).toBe("Se ve en el aula");
    expect(openHint("https://sunafil.gob.pe/norma.html")).toBe("Abre en pestaña nueva");
  });

  it("título sugerido desde el enlace", () => {
    expect(suggestTitle("https://example.com/files/ficha-inspeccion_arnes.pdf")).toBe(
      "Ficha inspeccion arnes",
    );
    expect(suggestTitle("https://youtu.be/abc")).toBe("Video");
    // Drive no expone el nombre del archivo: el docente lo escribe.
    expect(suggestTitle("https://drive.google.com/file/d/1Hq8aaaaaaaaaaaaaaaaaaaaaa/view")).toBe(
      "",
    );
    expect(suggestTitle("https://sunafil.gob.pe/")).toBe("sunafil.gob.pe");
  });
});
