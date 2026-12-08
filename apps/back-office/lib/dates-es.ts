const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "setiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
const MES_CORTO = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "set",
  "oct",
  "nov",
  "dic",
];
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** Fecha en Lima (evita que una medianoche UTC cambie el día). */
function lima(d: Date) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { y: +get("year"), m: +get("month") - 1, d: +get("day"), wd };
}

/** "14 nov 2026" */
export function shortDate(date: Date): string {
  const x = lima(date);
  return `${x.d} ${MES_CORTO[x.m]} ${x.y}`;
}

/** "15 dic" */
export function dayMonth(date: Date): string {
  const x = lima(date);
  return `${x.d} ${MES_CORTO[x.m]}`;
}

/** "mar 15 dic" */
export function weekdayDayMonth(date: Date): string {
  const x = lima(date);
  return `${DIAS[x.wd]} ${x.d} ${MES_CORTO[x.m]}`;
}

/** "del 6 al 31 de octubre de 2026" · "del 28 de setiembre al 9 de octubre de 2026" */
export function longRange(start: Date, end: Date): string {
  const a = lima(start);
  const b = lima(end);
  if (a.y === b.y && a.m === b.m) return `del ${a.d} al ${b.d} de ${MESES[b.m]} de ${b.y}`;
  if (a.y === b.y) return `del ${a.d} de ${MESES[a.m]} al ${b.d} de ${MESES[b.m]} de ${b.y}`;
  return `del ${a.d} de ${MESES[a.m]} de ${a.y} al ${b.d} de ${MESES[b.m]} de ${b.y}`;
}

/** "15 al 30 dic" · "28 dic al 9 ene" */
export function shortRange(start: Date, end: Date): string {
  const a = lima(start);
  const b = lima(end);
  return a.m === b.m && a.y === b.y
    ? `${a.d} al ${b.d} ${MES_CORTO[b.m]}`
    : `${a.d} ${MES_CORTO[a.m]} al ${b.d} ${MES_CORTO[b.m]}`;
}

/** "7 dic 2026 a las 21:40" en hora de Lima. */
export function limaDateTime(date: Date): string {
  const p = new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return `${shortDate(date)}, ${p}`;
}
