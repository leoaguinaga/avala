import "server-only";

import { prisma } from "@/server/db";
import { recordAudit } from "@/server/audit";
import {
  SessionContext,
  requireAuth,
  AuthorizationError,
  isOrgAdmin,
  isOrgStaff,
} from "@/server/policies";
import { loadOrgAccess } from "@/server/org-access";
import { log } from "@/server/log";
import { autoIssueCertificate } from "@/server/services/certificate-management.service";
import { sendCertificateIssuedEmail } from "@/server/services/access-email.service";
import { certificateProgress, finalScore, isApproved } from "@/lib/aula-rules";
import {
  AccessStatus,
  ClassroomLesson,
  ClassroomModule,
  ClassroomAssessment,
  ClassroomData,
} from "@/features/classroom/types";

export type { AccessStatus, ClassroomLesson, ClassroomModule, ClassroomAssessment, ClassroomData };

/**
 * Consulta integral para el Aula Virtual (Classroom).
 * Aplica políticas de acceso:
 * - Si es la organización, el docente del curso o el de alguno de sus grupos -> INSTRUCTOR_PREVIEW
 *   con todas las lecciones visibles (plan 004 §5 lo reemplaza por «Ver como alumno»).
 * - Si el estudiante no está matriculado -> NOT_ENROLLED.
 * - Si la matrícula está PENDING -> PENDING_PAYMENT (AC-11: no permite reproducir).
 * - Si la matrícula está ACTIVE o COMPLETED -> GRANTED con progreso real (AC-13).
 */
export async function getClassroomData(
  session: SessionContext | null | undefined,
  courseSlug: string,
): Promise<ClassroomData | null> {
  const user = requireAuth(session);

  const course = await prisma.course.findUnique({
    where: { slug: courseSlug },
    include: {
      organization: { select: { slug: true } },
      instructor: {
        select: {
          id: true,
          name: true,
          institution: true,
        },
      },
      modules: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
          },
        },
      },
      assessments: {
        orderBy: { createdAt: "asc" },
      },
      groups: { select: { instructorId: true } },
    },
  });

  if (!course) {
    return null;
  }

  // 1. Acceso del equipo: la organización, el dueño del contenido o un docente de grupo
  const access = await loadOrgAccess(session, course.organizationId);
  const canPreview =
    isOrgStaff(access) &&
    (isOrgAdmin(access) ||
      course.instructorId === user.id ||
      course.groups.some((g) => g.instructorId === user.id));
  if (canPreview) {
    const modules: ClassroomModule[] = course.modules.map((m) => ({
      id: m.id,
      title: m.title,
      order: m.order,
      lessons: m.lessons.map((l) => ({
        id: l.id,
        title: l.title,
        order: l.order,
        kind: l.kind,
        description: l.description,
        url: l.url,
        startsAt: l.startsAt ? l.startsAt.toISOString() : null,
        durationMin: l.durationMin,
        moduleId: l.moduleId,
        isCompleted: true, // El docente tiene vista completa
      })),
    }));

    const totalLessons = modules.flatMap((m) => m.lessons).length;

    return {
      course: {
        id: course.id,
        slug: course.slug,
        orgSlug: course.organization?.slug ?? null,
        title: course.title,
        summary: course.summary,
        category: course.category,
        level: course.level,
        hours: course.hours,
        instructorName: course.instructor.name,
        institution: course.instructor.institution,
        liveSessionUrl: course.liveSessionUrl,
      },
      accessStatus: "INSTRUCTOR_PREVIEW",
      modules,
      totalLessons,
      completedLessonsCount: totalLessons,
      progressPercent: 100,
      assessments: course.assessments.map((a) => ({
        id: a.id,
        title: a.title,
        description: a.description,
        passingScore: a.passingScore,
        submission: null,
      })),
    };
  }

  // 2. Acceso de estudiante: buscar matrícula del usuario en este curso
  const enrollment = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: user.id,
        courseId: course.id,
      },
    },
    include: {
      progress: true,
      submissions: true,
    },
  });

  if (!enrollment) {
    return {
      course: {
        id: course.id,
        slug: course.slug,
        orgSlug: course.organization?.slug ?? null,
        title: course.title,
        summary: course.summary,
        category: course.category,
        level: course.level,
        hours: course.hours,
        instructorName: course.instructor.name,
        institution: course.instructor.institution,
        liveSessionUrl: course.liveSessionUrl,
      },
      accessStatus: "NOT_ENROLLED",
      modules: [],
      totalLessons: course.modules.flatMap((m) => m.lessons).length,
      completedLessonsCount: 0,
      progressPercent: 0,
      assessments: [],
    };
  }

  // AC-11: Matrícula PENDIENTE u OBSERVADA no deja reproducir lecciones
  if (enrollment.status === "PENDING" || enrollment.status === "OBSERVED") {
    return {
      course: {
        id: course.id,
        slug: course.slug,
        orgSlug: course.organization?.slug ?? null,
        title: course.title,
        summary: course.summary,
        category: course.category,
        level: course.level,
        hours: course.hours,
        instructorName: course.instructor.name,
        institution: course.instructor.institution,
        liveSessionUrl: course.liveSessionUrl,
      },
      accessStatus: "PENDING_PAYMENT",
      enrollmentId: enrollment.id,
      enrollmentStatus: enrollment.status,
      modules: [],
      totalLessons: course.modules.flatMap((m) => m.lessons).length,
      completedLessonsCount: 0,
      progressPercent: 0,
      assessments: [],
    };
  }

  // 3. Matrícula ACTIVE o COMPLETED -> Acceso total
  // Último acceso (panel docente: «Último acceso», «Alumnos sin avance»). Como mucho una escritura
  // cada 10 minutos por alumno.
  if (!enrollment.lastAccessAt || Date.now() - enrollment.lastAccessAt.getTime() > 10 * 60_000) {
    await prisma.enrollment
      .update({ where: { id: enrollment.id }, data: { lastAccessAt: new Date() } })
      .catch(() => undefined);
  }

  const completedLessonIdSet = new Set(enrollment.progress.map((p) => p.lessonId));

  const modules: ClassroomModule[] = course.modules.map((m) => ({
    id: m.id,
    title: m.title,
    order: m.order,
    lessons: m.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      order: l.order,
      kind: l.kind,
      description: l.description,
      url: l.url,
      startsAt: l.startsAt ? l.startsAt.toISOString() : null,
      durationMin: l.durationMin,
      moduleId: l.moduleId,
      isCompleted: completedLessonIdSet.has(l.id),
    })),
  }));

  const totalLessons = modules.flatMap((m) => m.lessons).length;
  const completedLessonsCount = completedLessonIdSet.size;
  const progressPercent =
    totalLessons > 0 ? Math.round((completedLessonsCount / totalLessons) * 100) : 0;

  const assessments: ClassroomAssessment[] = course.assessments.map((a) => {
    const sub = enrollment.submissions.find((s) => s.assessmentId === a.id);
    return {
      id: a.id,
      title: a.title,
      description: a.description,
      passingScore: a.passingScore,
      submission: sub
        ? {
            id: sub.id,
            contentUrlOrText: sub.contentUrlOrText,
            score: sub.score,
            status: sub.status,
            feedback: sub.feedback,
            submittedAt: sub.submittedAt.toISOString(),
            gradedAt: sub.gradedAt ? sub.gradedAt.toISOString() : null,
          }
        : null,
    };
  });

  return {
    course: {
      id: course.id,
      slug: course.slug,
      orgSlug: course.organization?.slug ?? null,
      title: course.title,
      summary: course.summary,
      category: course.category,
      level: course.level,
      hours: course.hours,
      instructorName: course.instructor.name,
      institution: course.instructor.institution,
      liveSessionUrl: course.liveSessionUrl,
    },
    accessStatus: "GRANTED",
    enrollmentId: enrollment.id,
    enrollmentStatus: enrollment.status,
    modules,
    totalLessons,
    completedLessonsCount,
    progressPercent,
    assessments,
  };
}

/**
 * Verifica si se cumplen las condiciones para completar el curso (AC-14) con la regla del
 * certificado del curso (`lib/aula-rules.ts`): recursos revisados, quizzes, tareas obligatorias y
 * examen, según lo que la organización marcó.
 */
export async function checkAndCompleteCourse(enrollmentId: string): Promise<boolean> {
  const enrollment = await prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      course: {
        include: {
          modules: { include: { lessons: true } },
          assessments: true,
        },
      },
      progress: true,
      submissions: true,
    },
  });

  if (!enrollment || enrollment.status === "COMPLETED") {
    return false;
  }

  // Regla del certificado del curso (P4). Los recursos que cuentan son los que no son clase en vivo.
  const course = enrollment.course;
  const resources = course.modules.flatMap((m) => m.lessons).filter((l) => l.kind !== "LIVE");
  const reviewedIds = new Set(enrollment.progress.map((p) => p.lessonId));
  const progress = certificateProgress({
    rule: {
      lessons: course.certRequireLessons ?? true,
      quizzes: course.certRequireQuizzes ?? true,
      tasks: course.certRequireTasks ?? true,
      exam: course.certRequireExam ?? true,
    },
    lessons: {
      total: resources.length,
      reviewed: resources.filter((l) => reviewedIds.has(l.id)).length,
    },
    assessments: course.assessments.map((a) => ({
      id: a.id,
      title: a.title,
      kind: a.kind ?? "TASK",
      required: a.required ?? true,
      approved: enrollment.submissions.some(
        (s) => s.assessmentId === a.id && isApproved(s, a.passingScore),
      ),
    })),
    grade: {
      min: course.certMinGrade,
      value: finalScore(course.assessments, enrollment.submissions),
    },
  });

  // Sin nada que exigir no se completa solo (un curso vacío no certifica).
  if (progress.items.length === 0 || !progress.met) {
    return false;
  }

  // Ambas condiciones cumplidas -> Transición a COMPLETED
  await prisma.enrollment.update({
    where: { id: enrollmentId },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
    },
  });

  await recordAudit({
    actorId: enrollment.userId,
    action: "COMPLETE_COURSE",
    target: { type: "Enrollment", id: enrollment.id },
    organizationId: enrollment.course.organizationId,
    metadata: {
      courseId: enrollment.courseId,
      courseTitle: enrollment.course.title,
      completedAt: new Date().toISOString(),
    },
  });

  // P3c «Emisión automática al aprobar»: el certificado sale solo y el alumno recibe el correo.
  if (course.certAutoIssue) {
    try {
      const code = await autoIssueCertificate(enrollment.id);
      if (code) await sendCertificateIssuedEmail(code);
    } catch (err) {
      log.error("certificados", "No se pudo emitir el certificado automático", err, {
        enrollmentId: enrollment.id,
      });
    }
  }

  return true;
}

/**
 * Marca o desmarca una lección como completada (AC-13).
 */
export async function toggleLessonProgress(
  session: SessionContext | null | undefined,
  input: {
    courseSlug: string;
    lessonId: string;
    completed: boolean;
  },
) {
  const user = requireAuth(session);

  const course = await prisma.course.findUnique({
    where: { slug: input.courseSlug },
    select: { id: true, title: true },
  });

  if (!course) {
    throw new AuthorizationError("Curso no encontrado", 404);
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: user.id,
        courseId: course.id,
      },
    },
  });

  if (!enrollment || (enrollment.status !== "ACTIVE" && enrollment.status !== "COMPLETED")) {
    throw new AuthorizationError(
      "No tienes una matrícula activa para registrar avance en este curso",
      403,
    );
  }

  // Validar pertenencia de la lección
  const lesson = await prisma.lesson.findFirst({
    where: {
      id: input.lessonId,
      module: { courseId: course.id },
    },
  });

  if (!lesson) {
    throw new AuthorizationError("La lección no pertenece a este curso", 400);
  }

  if (input.completed) {
    await prisma.lessonProgress.upsert({
      where: {
        enrollmentId_lessonId: {
          enrollmentId: enrollment.id,
          lessonId: input.lessonId,
        },
      },
      create: {
        enrollmentId: enrollment.id,
        lessonId: input.lessonId,
        completedAt: new Date(),
      },
      update: {
        completedAt: new Date(),
      },
    });
  } else {
    await prisma.lessonProgress.deleteMany({
      where: {
        enrollmentId: enrollment.id,
        lessonId: input.lessonId,
      },
    });
  }

  // Comprobar si con este avance se completa el programa (AC-14)
  const courseJustCompleted = await checkAndCompleteCourse(enrollment.id);

  // Recalcular métricas
  const totalLessons = await prisma.lesson.count({
    where: { module: { courseId: course.id } },
  });
  const completedLessons = await prisma.lessonProgress.count({
    where: { enrollmentId: enrollment.id },
  });
  const progressPercent =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const currentEnrollment = await prisma.enrollment.findUnique({
    where: { id: enrollment.id },
    select: { status: true },
  });

  return {
    success: true,
    isCompleted: input.completed,
    completedCount: completedLessons,
    totalCount: totalLessons,
    progressPercent,
    enrollmentStatus: currentEnrollment?.status ?? enrollment.status,
    courseJustCompleted,
  };
}
