/**
 * Calendario de bloques de un grupo (docs/modelo-aula.md §3). El curso es la plantilla; cada grupo
 * reparte sus bloques en el tiempo:
 * - Semanas: el bloque i abre el día de inicio + 7·i días.
 * - Unidades o módulos: el rango del grupo (inicio → fin) se divide en partes iguales; si el grupo no
 *   tiene fin, se usa una semana por bloque.
 *
 * Mientras no exista `ModuleSchedule` (fechas a mano por bloque), esta es la regla.
 */

export type BlockLabel = "WEEK" | "UNIT" | "MODULE";

const DAY = 86_400_000;

export const BLOCK_NOUN: Record<BlockLabel, { one: string; many: string }> = {
  WEEK: { one: "Semana", many: "Semanas" },
  UNIT: { one: "Unidad", many: "Unidades" },
  MODULE: { one: "Módulo", many: "Módulos" },
};

export interface BlockWindow {
  opensAt: Date;
  closesAt: Date;
}

export function blockWindows(params: {
  label: BlockLabel;
  count: number;
  startsAt: Date;
  endsAt?: Date | null;
}): BlockWindow[] {
  const { label, count, startsAt, endsAt } = params;
  if (count <= 0) return [];
  const start = startsAt.getTime();
  const span =
    label !== "WEEK" && endsAt && endsAt.getTime() > start
      ? (endsAt.getTime() - start) / count
      : 7 * DAY;
  return Array.from({ length: count }, (_, i) => ({
    opensAt: new Date(start + span * i),
    closesAt: new Date(start + span * (i + 1) - 1),
  }));
}

/**
 * En qué bloque va el grupo en la fecha dada: índice 0-based, -1 si aún no empieza y `count` si ya
 * terminó todos.
 */
export function currentBlockIndex(windows: BlockWindow[], at: Date): number {
  if (windows.length === 0) return -1;
  const t = at.getTime();
  if (t < windows[0].opensAt.getTime()) return -1;
  const i = windows.findIndex((w) => t >= w.opensAt.getTime() && t <= w.closesAt.getTime());
  return i === -1 ? windows.length : i;
}

/** «semana 2 de 6» · «empieza el 10 ene» · «terminó». */
export function progressLabel(params: {
  label: BlockLabel;
  windows: BlockWindow[];
  at: Date;
  formatDate: (d: Date) => string;
}): string {
  const { label, windows, at, formatDate } = params;
  const i = currentBlockIndex(windows, at);
  const noun = BLOCK_NOUN[label].one.toLowerCase();
  if (windows.length === 0) return "sin bloques";
  if (i === -1) return `empieza el ${formatDate(windows[0].opensAt)}`;
  if (i >= windows.length) return "terminó";
  return `${noun} ${i + 1} de ${windows.length}`;
}
