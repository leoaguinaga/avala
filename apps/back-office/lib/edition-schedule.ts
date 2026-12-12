import type { BlockWindow } from "@/lib/block-schedule";

/**
 * Calendario de una edición (grupo) del curso — Figma 11 · D2. Puro: lo usan el formulario (vista
 * previa al escribir la fecha de inicio) y el servidor (que guarda lo mismo).
 *
 * Todas las fechas se interpretan en Lima (UTC−5, sin horario de verano).
 */

const LIMA_OFFSET = "-05:00";
const DAY = 86_400_000;

export const WEEKDAYS = [
  { value: 0, short: "dom", long: "domingo", plural: "domingos" },
  { value: 1, short: "lun", long: "lunes", plural: "lunes" },
  { value: 2, short: "mar", long: "martes", plural: "martes" },
  { value: 3, short: "mié", long: "miércoles", plural: "miércoles" },
  { value: 4, short: "jue", long: "jueves", plural: "jueves" },
  { value: 5, short: "vie", long: "viernes", plural: "viernes" },
  { value: 6, short: "sáb", long: "sábado", plural: "sábados" },
] as const;

/** «2026-03-03» + «19:00» → instante en Lima. `null` si no es una fecha válida. */
export function limaDate(ymd: string, hm = "00:00"): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd) || !/^\d{2}:\d{2}$/.test(hm)) return null;
  const d = new Date(`${ymd}T${hm}:00${LIMA_OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Instante → «2026-03-03» en Lima. */
export function ymdOf(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(d);
}

/** Instante → «19:00» en Lima. */
export function hmOf(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
}

/** Día de la semana (0 = domingo) en Lima. */
export function limaWeekday(d: Date): number {
  return new Date(d.getTime() - 5 * 3_600_000).getUTCDay();
}

/** «19:00» → «7:00 p. m.» */
export function clock12(hm: string): string {
  const [h, m] = hm.split(":").map(Number);
  const suffix = h >= 12 ? "p. m." : "a. m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Rótulo del horario del grupo: «jue 7:00 p. m.» (va en `CourseGroup.scheduleLabel`). */
export function scheduleLabel(weekday: number, hm: string): string {
  return `${WEEKDAYS[weekday]?.short ?? ""} ${clock12(hm)}`.trim();
}

export interface LiveRecurrence {
  weekday: number;
  /** «19:00» */
  time: string;
  durationMin: number;
}

export interface PlannedClass {
  startsAt: Date;
  /** Índice del bloque (0-based) en el que cae. */
  blockIndex: number;
}

/**
 * Una clase por bloque en el día de la semana elegido, dentro de la ventana del bloque. Si el bloque
 * no tiene ese día (ventanas de menos de una semana), no lleva clase.
 */
export function plannedClasses(windows: BlockWindow[], r: LiveRecurrence): PlannedClass[] {
  const out: PlannedClass[] = [];
  windows.forEach((w, i) => {
    const first = limaDate(ymdOf(w.opensAt));
    if (!first) return;
    for (let k = 0; k < 7; k++) {
      const day = new Date(first.getTime() + k * DAY);
      if (day.getTime() > w.closesAt.getTime()) break;
      if (limaWeekday(day) !== r.weekday) continue;
      const at = limaDate(ymdOf(day), r.time);
      if (at && at.getTime() >= w.opensAt.getTime() && at.getTime() <= w.closesAt.getTime()) {
        out.push({ startsAt: at, blockIndex: i });
      }
      break;
    }
  });
  return out;
}

/** Proveedor de la sala por el enlace: «Zoom», «Meet», «Teams» o `null`. */
export function roomProvider(url: string | null | undefined): "Zoom" | "Meet" | "Teams" | null {
  if (!url) return null;
  try {
    const host = new URL(url).hostname;
    if (/(^|\.)zoom\.us$/.test(host)) return "Zoom";
    if (host === "meet.google.com") return "Meet";
    if (/(^|\.)teams\.(microsoft|live)\.com$/.test(host)) return "Teams";
  } catch {
    return null;
  }
  return null;
}

/** Siguiente lunes (o hoy si es lunes) en Lima, como «YYYY-MM-DD». */
export function nextMonday(now: Date): string {
  const today = limaDate(ymdOf(now))!;
  const wd = limaWeekday(today);
  const add = wd === 1 ? 7 : (8 - wd) % 7 || 7;
  return ymdOf(new Date(today.getTime() + add * DAY));
}
