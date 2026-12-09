/**
 * Textos de fecha del panel (hora de Lima): «hace 2 días», «hoy, 21:14», «Lunes 23 de noviembre»,
 * «jueves 7:00 p. m.». Funciones puras: reciben `now` para poder probarlas.
 */

const TZ = "America/Lima";
const DAY = 86_400_000;

function limaParts(d: Date) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
  return p; // "2026-11-23"
}

/** Días de calendario (en Lima) entre dos fechas: 0 = mismo día, 1 = ayer… */
export function calendarDaysBetween(earlier: Date, later: Date): number {
  const a = Date.parse(`${limaParts(earlier)}T00:00:00Z`);
  const b = Date.parse(`${limaParts(later)}T00:00:00Z`);
  return Math.round((b - a) / DAY);
}

/** «21:14» en Lima. */
export function clock24(d: Date): string {
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
}

/** «7:00 p. m.» en Lima. */
export function clock12(d: Date): string {
  const s = new Intl.DateTimeFormat("es-PE", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return s
    .replace(/\s+/g, " ")
    .replace(/a\.?\s?m\.?/i, "a. m.")
    .replace(/p\.?\s?m\.?/i, "p. m.");
}

/** «jueves» en Lima. */
export function weekdayName(d: Date): string {
  return new Intl.DateTimeFormat("es-PE", { timeZone: TZ, weekday: "long" }).format(d);
}

/** «Lunes 23 de noviembre» (cabecera de Pendientes). */
export function longDayTitle(d: Date): string {
  const s = new Intl.DateTimeFormat("es-PE", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
  })
    .format(d)
    .replace(",", "");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** «Martes 13 de enero» sin mayúscula inicial forzada: «martes 13 de enero». */
export function dayTitle(d: Date): string {
  return longDayTitle(d).toLowerCase();
}

/** Entregas y consultas: «hace 5 h», «hace 1 día», «hace 2 días», «hace 1 semana». */
export function ago(d: Date, now: Date): string {
  const ms = Math.max(0, now.getTime() - d.getTime());
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const days = Math.floor(h / 24);
  if (days < 7) return days === 1 ? "hace 1 día" : `hace ${days} días`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return weeks === 1 ? "hace 1 semana" : `hace ${weeks} semanas`;
  const months = Math.floor(days / 30);
  return months <= 1 ? "hace 1 mes" : `hace ${months} meses`;
}

/** Último acceso del alumno: «hoy, 21:14», «ayer», «hace 3 días», «nunca entró». */
export function lastSeen(d: Date | null | undefined, now: Date): string {
  if (!d) return "nunca entró";
  const days = calendarDaysBetween(d, now);
  if (days <= 0) return `hoy, ${clock24(d)}`;
  if (days === 1) return "ayer";
  return ago(d, now);
}

/** «ayer», «hoy» o «hace N días» para listas compactas (Alumnos, Ayuda). */
export function shortSeen(d: Date | null | undefined, now: Date): string {
  if (!d) return "nunca entró";
  const days = calendarDaysBetween(d, now);
  if (days <= 0) return "hoy";
  if (days === 1) return "ayer";
  return ago(d, now);
}

/** «DNI ••••5821» (Ley 29733: solo los 4 últimos). */
export function maskedDni(documentType: string | null | undefined, n: string | null | undefined) {
  if (!n) return "Sin documento";
  const label = documentType === "CE" ? "CE" : "DNI";
  return `${label} ••••${n.trim().slice(-4)}`;
}

/** «S/ 540.00» (soles, dos decimales, coma de miles). */
export function soles(n: number): string {
  return `S/ ${new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)}`;
}

/** «Yape, Plin y transferencia»: une con comas y «y»; desde el segundo, en minúscula. */
export function joinSpanish(items: string[]): string {
  const xs = items.map((s, i) => (i === 0 ? s : s.charAt(0).toLowerCase() + s.slice(1)));
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
}

/**
 * Cuándo vence o venció algo, para una tabla: «hoy 6:00 p. m.», «mañana 9:14 a. m.», «ayer»,
 * «el jueves 7:00 p. m.», «hace 3 días».
 */
export function whenText(d: Date, now: Date): string {
  const days = calendarDaysBetween(now, d);
  if (days === 0) return `hoy ${clock12(d)}`;
  if (days === 1) return `mañana ${clock12(d)}`;
  if (days === -1) return "ayer";
  if (days > 1 && days < 7) return `el ${weekdayName(d)} ${clock12(d)}`;
  if (days < -1) return ago(d, now);
  return dayTitle(d);
}

/** «6 dic» en Lima. */
export function shortDate(d: Date): string {
  return new Intl.DateTimeFormat("es-PE", { timeZone: TZ, day: "numeric", month: "short" })
    .format(d)
    .replace(".", "");
}

/** «diciembre» en Lima. */
export function monthName(d: Date): string {
  return new Intl.DateTimeFormat("es-PE", { timeZone: TZ, month: "long" }).format(d);
}

/** Primer instante del mes de `d` en Lima (UTC-5, sin horario de verano). */
export function startOfLimaMonth(d: Date): Date {
  const [y, m] = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
  })
    .format(d)
    .split("-")
    .map(Number);
  return new Date(Date.UTC(y, m - 1, 1, 5));
}
