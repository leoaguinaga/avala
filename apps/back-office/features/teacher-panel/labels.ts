import type { StatusTone } from "@/components/avala/status-badge";
import type { CourseState, StudentState } from "@/server/services/teacher-panel.service";

export const COURSE_STATE_BADGE: Record<CourseState, { label: string; tone: StatusTone }> = {
  published: { label: "Publicado", tone: "success" },
  draft: { label: "Borrador", tone: "neutral" },
  archived: { label: "Archivado", tone: "neutral" },
};

export const STUDENT_STATE_BADGE: Record<StudentState, { label: string; tone: StatusTone }> = {
  in_progress: { label: "En curso", tone: "info" },
  finished: { label: "Finalizado", tone: "success" },
  failed: { label: "Desaprobado", tone: "danger" },
  invited: { label: "Sin empezar", tone: "neutral" },
  to_confirm: { label: "Por confirmar", tone: "warning" },
  invitation: { label: "Invitada", tone: "neutral" },
};
