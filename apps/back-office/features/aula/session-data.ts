import { shortRange } from "@/lib/dates-es";
import type { AulaAssessment, AulaCourse, AulaLive, AulaResource, AulaSession } from "./types";

/**
 * Datos de la página de una sesión (plan 006 · S1–S3). Puro: lo arma la página a partir del aula
 * del curso que ya se cargó.
 */

export interface SessionNeighbor {
  n: number;
  label: string;
  /** El bloque aún no abre: el botón va deshabilitado con «se abre el …». */
  opensAt: string | null;
  locked: boolean;
}

export interface SessionPageData {
  slug: string;
  courseTitle: string;
  instructorName: string;
  session: AulaSession;
  total: number;
  /** «Semana 2» */
  blockLabel: string;
  /** «Semana 2 · 13 al 17 ene · sesión 2 de 6» */
  eyebrow: string;
  locked: boolean;
  opensAt: string | null;
  materials: AulaResource[];
  lives: AulaLive[];
  tasks: AulaAssessment[];
  quizzes: AulaAssessment[];
  prev: SessionNeighbor | null;
  next: SessionNeighbor | null;
}

function neighborLabel(course: AulaCourse, s: AulaSession) {
  return s.countInBlock === 1 ? `${course.blockNoun.one} ${s.blockIndex + 1}` : `Sesión ${s.n}`;
}

export function sessionPageData(course: AulaCourse, n: number): SessionPageData | null {
  const session = course.sessions.find((s) => s.n === n);
  if (!session) return null;
  const block = course.blocks[session.blockIndex]!;
  const locked = session.state === "upcoming";
  const range =
    block.opensAt && block.closesAt
      ? shortRange(new Date(block.opensAt), new Date(block.closesAt))
      : null;
  const blockLabel = `${course.blockNoun.one} ${session.blockIndex + 1}`;
  const pick = (id: string) => course.assessments.find((a) => a.id === id);
  const assessments = session.assessmentIds.map(pick).filter((a): a is AulaAssessment => !!a);
  const neighbor = (s: AulaSession | undefined): SessionNeighbor | null =>
    s
      ? {
          n: s.n,
          label: neighborLabel(course, s),
          opensAt: course.blocks[s.blockIndex]?.opensAt ?? null,
          locked: s.state === "upcoming",
        }
      : null;

  return {
    slug: course.slug,
    courseTitle: course.title,
    instructorName: course.instructorName,
    session,
    total: course.sessions.length,
    blockLabel,
    eyebrow: [blockLabel, range, `sesión ${session.n} de ${course.sessions.length}`]
      .filter(Boolean)
      .join(" · "),
    locked,
    opensAt: block.opensAt,
    // Un bloque cerrado no expone sus recursos (vienen vacíos del servicio).
    materials: session.lessonIds
      .map((id) => block.resources.find((r) => r.id === id))
      .filter((r): r is AulaResource => !!r),
    lives: course.lives.filter((l) => session.liveIds.includes(l.id)),
    tasks: assessments.filter((a) => a.kind === "TASK"),
    quizzes: assessments.filter((a) => a.kind !== "TASK"),
    prev: neighbor(course.sessions.find((s) => s.n === n - 1)),
    next: neighbor(course.sessions.find((s) => s.n === n + 1)),
  };
}
