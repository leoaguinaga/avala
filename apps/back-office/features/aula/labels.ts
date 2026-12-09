import type { StatusTone } from "@/components/avala/status-badge";
import type { AssessmentKind, AssessmentState } from "@/lib/aula-rules";
import type { CourseCardState } from "./types";

export const ASSESSMENT_KIND_LABEL: Record<AssessmentKind, string> = {
  TASK: "Tarea",
  QUIZ: "Quiz",
  EXAM: "Examen final",
};

export const ASSESSMENT_STATE_BADGE: Record<AssessmentState, { label: string; tone: StatusTone }> =
  {
    locked: { label: "Aún no se abre", tone: "neutral" },
    unavailable: { label: "Aún no disponible", tone: "neutral" },
    todo: { label: "Por entregar", tone: "info" },
    overdue: { label: "Fuera de plazo", tone: "warning" },
    submitted: { label: "En revisión", tone: "info" },
    approved: { label: "Aprobada", tone: "success" },
    observed: { label: "Observada", tone: "danger" },
  };

export const COURSE_STATE_BADGE: Record<CourseCardState, { label: string; tone: StatusTone }> = {
  in_progress: { label: "En curso", tone: "info" },
  not_started: { label: "Por empezar", tone: "neutral" },
  finished: { label: "Finalizado", tone: "success" },
  pending: { label: "Pendiente de pago", tone: "warning" },
  observed: { label: "Pago observado", tone: "danger" },
};
