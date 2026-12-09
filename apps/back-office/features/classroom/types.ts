import type { ResourceKind } from "@/lib/resource-links";

export type AccessStatus = "GRANTED" | "PENDING_PAYMENT" | "NOT_ENROLLED" | "INSTRUCTOR_PREVIEW";

export interface ClassroomLesson {
  id: string;
  title: string;
  order: number;
  kind: ResourceKind;
  description: string | null;
  url: string | null;
  /** ISO, solo para clases en vivo. */
  startsAt: string | null;
  durationMin: number;
  moduleId: string;
  isCompleted: boolean;
}

export interface ClassroomModule {
  id: string;
  title: string;
  order: number;
  lessons: ClassroomLesson[];
  /** ISO: fecha en que el bloque se abre para el grupo (vista «Ver como alumno»). */
  opensAt?: string | null;
  /** El bloque aún no se abre en la fecha que se está mirando. */
  locked?: boolean;
}

export interface ClassroomAssessment {
  id: string;
  title: string;
  description: string | null;
  passingScore: number;
  submission: {
    id: string;
    contentUrlOrText: string;
    score: number | null;
    status: "PENDING" | "APPROVED" | "REJECTED";
    feedback: string | null;
    submittedAt: string;
    gradedAt: string | null;
  } | null;
}

export interface ClassroomData {
  course: {
    id: string;
    slug: string;
    /** Organización dueña: arma el enlace a la ficha pública /o/{org}/cursos/{curso}. */
    orgSlug: string | null;
    title: string;
    summary: string | null;
    category: string;
    level: string;
    hours: number;
    instructorName: string;
    institution: string | null;
    /** Sala fija del curso (Zoom/Meet), si el docente la configuró. */
    liveSessionUrl: string | null;
  };
  accessStatus: AccessStatus;
  enrollmentId?: string;
  enrollmentStatus?: "PENDING" | "OBSERVED" | "ACTIVE" | "COMPLETED";
  modules: ClassroomModule[];
  totalLessons: number;
  completedLessonsCount: number;
  progressPercent: number;
  assessments: ClassroomAssessment[];
  /** Nombre de los bloques: «Semana», «Unidad» o «Módulo». */
  blockNoun?: string;
}
