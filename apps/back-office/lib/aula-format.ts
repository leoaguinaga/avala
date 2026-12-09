/**
 * Textos de fecha del aula del alumno (hora de Lima). Puras: reciben `now`.
 */
import { calendarDaysBetween, clock12 } from "@/lib/panel-format";
import { weekdayDayMonth } from "@/lib/dates-es";

/** «hoy», «mañana», «ayer» o «jue 18 dic». */
export function relativeDay(d: Date, now: Date): string {
  const diff = calendarDaysBetween(now, d);
  if (diff === 0) return "hoy";
  if (diff === 1) return "mañana";
  if (diff === -1) return "ayer";
  return weekdayDayMonth(d);
}

/** «hoy, 7:00 p. m.» · «jue 18 dic, 7:00 p. m.» */
export function whenLabel(d: Date, now: Date): string {
  return `${relativeDay(d, now)}, ${clock12(d)}`;
}

/** Plazo de una tarea: «Vence hoy» · «Vence mañana» · «Vence el jue 18 dic» · «Venció el …». */
export function dueLabel(dueAt: Date | null, now: Date): string {
  if (!dueAt) return "Sin plazo";
  const day = relativeDay(dueAt, now);
  const named = day === "hoy" || day === "mañana" || day === "ayer";
  if (dueAt.getTime() < now.getTime()) return named ? `Venció ${day}` : `Venció el ${day}`;
  return named ? `Vence ${day}` : `Vence el ${day}`;
}
