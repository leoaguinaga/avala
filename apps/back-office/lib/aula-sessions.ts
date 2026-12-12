/**
 * Sesiones del aula (plan 006). Un bloque (semana, unidad o módulo) puede tener varias sesiones; si
 * el docente no las definió, el bloque entero es una sola sesión «implícita». Cada sesión es una
 * página del aula: /aula/cursos/[slug]/sesion/[n], con n global (1 = primera sesión del curso).
 *
 * Reglas:
 * - Un recurso o evaluación sin sesión (o con una sesión que ya no existe) va a la última sesión de
 *   su bloque: lo recién agregado aparece al final.
 * - Las clases en vivo del grupo van a la primera sesión de su bloque.
 *
 * Puro: lo usan el servicio del aula y las pruebas.
 */

export interface SessionBlockInput {
  id: string;
  title: string;
  sessions: { id: string; title: string }[];
  lessons: { id: string; sessionId: string | null }[];
  assessments: { id: string; sessionId: string | null }[];
  liveIds: string[];
}

export interface SessionCore {
  /** 1-based, global en el curso. */
  n: number;
  /** Id de la sesión, o `bloque:{id}` si es implícita. */
  id: string;
  title: string;
  implicit: boolean;
  blockId: string;
  blockIndex: number;
  /** 0-based dentro del bloque y cuántas tiene el bloque. */
  indexInBlock: number;
  countInBlock: number;
  lessonIds: string[];
  assessmentIds: string[];
  liveIds: string[];
}

export function buildSessions(blocks: SessionBlockInput[]): SessionCore[] {
  const out: SessionCore[] = [];
  blocks.forEach((b, blockIndex) => {
    const explicit = b.sessions.length > 0;
    const list = explicit ? b.sessions : [{ id: `bloque:${b.id}`, title: b.title }];
    const known = new Set(list.map((s) => s.id));
    const last = list[list.length - 1]!.id;
    const where = (sessionId: string | null) =>
      !explicit ? last : sessionId && known.has(sessionId) ? sessionId : last;
    list.forEach((s, i) => {
      out.push({
        n: out.length + 1,
        id: s.id,
        title: s.title,
        implicit: !explicit,
        blockId: b.id,
        blockIndex,
        indexInBlock: i,
        countInBlock: list.length,
        lessonIds: b.lessons.filter((l) => where(l.sessionId) === s.id).map((l) => l.id),
        assessmentIds: b.assessments.filter((a) => where(a.sessionId) === s.id).map((a) => a.id),
        liveIds: i === 0 ? b.liveIds : [],
      });
    });
  });
  return out;
}

/**
 * ¿Se puede empezar el quiz de la sesión? Cuando todos sus materiales están marcados como vistos.
 * Sin materiales, sí.
 */
export function sessionQuizUnlocked(materials: { reviewed: boolean }[]): boolean {
  return materials.every((m) => m.reviewed);
}
