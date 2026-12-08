/** Fechas cortas en español y en hora de Lima (una medianoche UTC no cambia el día). */
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

function lima(date: Date) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
  }).formatToParts(date);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { y: +get("year"), m: +get("month") - 1, d: +get("day"), wd };
}

/** «15 dic» */
export function dayMonth(date: Date): string {
  const x = lima(date);
  return `${x.d} ${MES[x.m]}`;
}

/** «mar 15 dic» */
export function weekdayDayMonth(date: Date): string {
  const x = lima(date);
  return `${DIAS[x.wd]} ${x.d} ${MES[x.m]}`;
}

/** «15 al 30 dic» · «28 dic al 9 ene» */
export function shortRange(start: Date, end: Date): string {
  const a = lima(start);
  const b = lima(end);
  return a.m === b.m && a.y === b.y
    ? `${a.d} al ${b.d} ${MES[b.m]}`
    : `${a.d} ${MES[a.m]} al ${b.d} ${MES[b.m]}`;
}

/** «mié 17 dic, 21:40» para plazos de reserva. */
export function holdLabel(iso: string): string {
  return new Intl.DateTimeFormat("es-PE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Lima",
  })
    .format(new Date(iso))
    .replace(/\./g, "");
}
