import "server-only";

import { prisma } from "@/server/db";
import { recordAudit } from "@/server/audit";
import {
  SessionContext,
  requireAuth,
  AuthorizationError,
  assertCanTeachGroup,
  isOrgStaff,
  staffEnrollmentScope,
} from "@/server/policies";
import { getActiveOrgAccess, requireOrgRole } from "@/server/org-access";
import { checkAndCompleteCourse } from "@/server/services/classroom.service";
import { blockWindows } from "@/lib/block-schedule";
import { isApproved } from "@/lib/aula-rules";
import { maskDocumentNumber } from "@/server/services/certificate.service";
import { StudentAssignmentItem, InstructorSubmissionItem } from "@/features/assignments/types";

export type { StudentAssignmentItem, InstructorSubmissionItem };

/**
 * Obtiene las evaluaciones para un estudiante o las entregas para un instructor.
 */
export async function getAssignmentsForUser(session: SessionContext | null | undefined): Promise<{
  role: "STUDENT" | "INSTRUCTOR";
  studentAssignments: StudentAssignmentItem[];
  instructorSubmissions: InstructorSubmissionItem[];
}> {
  const user = requireAuth(session);
  const access = await getActiveOrgAccess(session);

  if (access && isOrgStaff(access)) {
    // Entregas de los grupos que enseña (la organización ve todas las de sus cursos)
    const submissions = await prisma.submission.findMany({
      where: { enrollment: staffEnrollmentScope(access) },
      include: {
        assessment: {
          include: {
            course: true,
          },
        },
        enrollment: {
          include: {
            user: true,
          },
        },
      },
      orderBy: { submittedAt: "desc" },
    });

    const instructorSubmissions: InstructorSubmissionItem[] = submissions.map((sub) => {
      const student = sub.enrollment.user;
      return {
        id: sub.id,
        assessmentId: sub.assessmentId,
        assessmentTitle: sub.assessment.title,
        courseId: sub.assessment.course.id,
        courseTitle: sub.assessment.course.title,
        passingScore: sub.assessment.passingScore,
        studentId: student.id,
        studentName: student.name,
        studentEmail: student.email,
        studentDocumentMasked: student.documentNumber
          ? maskDocumentNumber(student.documentNumber)
          : "Sin DNI",
        contentUrlOrText: sub.contentUrlOrText,
        score: sub.score,
        status: sub.status,
        feedback: sub.feedback,
        submittedAt: sub.submittedAt.toISOString(),
        gradedAt: sub.gradedAt ? sub.gradedAt.toISOString() : null,
      };
    });

    return {
      role: "INSTRUCTOR",
      studentAssignments: [],
      instructorSubmissions,
    };
  }

  // Estudiante: Buscar evaluaciones de sus cursos activos o completados
  const enrollments = await prisma.enrollment.findMany({
    where: {
      userId: user.id,
      status: { in: ["ACTIVE", "COMPLETED"] },
    },
    include: {
      course: {
        include: {
          assessments: true,
        },
      },
      submissions: true,
    },
  });

  const studentAssignments: StudentAssignmentItem[] = [];

  for (const enr of enrollments) {
    for (const assessment of enr.course.assessments) {
      const sub = enr.submissions.find((s) => s.assessmentId === assessment.id);
      studentAssignments.push({
        id: assessment.id,
        title: assessment.title,
        description: assessment.description,
        passingScore: assessment.passingScore,
        courseId: enr.course.id,
        courseTitle: enr.course.title,
        courseSlug: enr.course.slug,
        enrollmentId: enr.id,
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
      });
    }
  }

  return {
    role: "STUDENT",
    studentAssignments,
    instructorSubmissions: [],
  };
}

/**
 * Entrega de tarea por un estudiante (texto o URL).
 */
export async function submitAssignment(
  session: SessionContext | null | undefined,
  input: {
    enrollmentId: string;
    assessmentId: string;
    contentUrlOrText: string;
  },
) {
  const user = requireAuth(session);

  const trimmedContent = input.contentUrlOrText.trim();
  if (trimmedContent.length < 5) {
    throw new AuthorizationError(
      "La entrega debe contener un enlace o descripción de al menos 5 caracteres",
      400,
    );
  }

  // Validar matrícula del alumno
  const enrollment = await prisma.enrollment.findUnique({
    where: { id: input.enrollmentId },
    include: { course: true },
  });

  if (!enrollment || enrollment.userId !== user.id) {
    throw new AuthorizationError("No eres el titular de esta matrícula", 403);
  }

  if (enrollment.status === "PENDING" || enrollment.status === "OBSERVED") {
    throw new AuthorizationError("Tu matrícula está pendiente de confirmación de pago", 403);
  }

  // Validar evaluación
  const assessment = await prisma.assessment.findUnique({
    where: { id: input.assessmentId },
  });

  if (!assessment || assessment.courseId !== enrollment.courseId) {
    throw new AuthorizationError("La evaluación no pertenece a este curso", 400);
  }

  // Solo las tareas se entregan con enlace o texto; quizzes y examen se rinden en Avala.
  if (assessment.kind && assessment.kind !== "TASK") {
    throw new AuthorizationError("Esta evaluación no se entrega con enlace o texto", 400);
  }

  // El bloque de la tarea debe estar abierto para el grupo del alumno (plan 005 §1).
  if (assessment.moduleId && enrollment.groupId) {
    const [group, modules] = await Promise.all([
      prisma.courseGroup.findUnique({ where: { id: enrollment.groupId } }),
      prisma.module.findMany({
        where: { courseId: enrollment.courseId },
        orderBy: { order: "asc" },
        select: { id: true },
      }),
    ]);
    const index = modules.findIndex((m) => m.id === assessment.moduleId);
    if (group && index >= 0) {
      const windows = blockWindows({
        label: enrollment.course.blockLabel,
        count: modules.length,
        startsAt: group.startsAt,
        endsAt: group.endsAt,
      });
      if (windows[index] && windows[index].opensAt.getTime() > Date.now()) {
        throw new AuthorizationError("Esta tarea se habilita cuando se abra su bloque", 403);
      }
    }
  }

  // Buscar si ya existe entrega previa para actualizar o crear nueva
  const existing = await prisma.submission.findFirst({
    where: {
      enrollmentId: enrollment.id,
      assessmentId: assessment.id,
    },
  });

  if (existing && isApproved(existing, assessment.passingScore)) {
    throw new AuthorizationError("Esta tarea ya está aprobada", 400);
  }

  let submission;
  if (existing) {
    submission = await prisma.submission.update({
      where: { id: existing.id },
      data: {
        contentUrlOrText: trimmedContent,
        status: "PENDING",
        score: null,
        feedback: null,
        submittedAt: new Date(),
        gradedAt: null,
      },
    });
  } else {
    submission = await prisma.submission.create({
      data: {
        enrollmentId: enrollment.id,
        assessmentId: assessment.id,
        contentUrlOrText: trimmedContent,
        status: "PENDING",
        submittedAt: new Date(),
      },
    });
  }

  return {
    success: true,
    submissionId: submission.id,
    status: submission.status,
  };
}

/**
 * Calificación de una entrega por el docente con nota (0-20) y feedback (AC-14).
 * Si la nota es aprobatoria (>= passingScore) y todas las lecciones están completas,
 * la matrícula pasa a COMPLETED.
 */
export async function gradeAssignment(
  session: SessionContext | null | undefined,
  input: {
    submissionId: string;
    score: number;
    feedback?: string;
  },
) {
  requireAuth(session);

  if (input.score < 0 || input.score > 20 || isNaN(input.score)) {
    throw new AuthorizationError("La nota debe estar entre 0 y 20", 400);
  }

  const submission = await prisma.submission.findUnique({
    where: { id: input.submissionId },
    include: {
      assessment: {
        include: { course: true },
      },
      enrollment: { include: { group: { select: { instructorId: true } } } },
    },
  });

  if (!submission) {
    throw new AuthorizationError("Entrega no encontrada", 404);
  }

  // Califica la organización o el docente del grupo del alumno (plan 004 §1)
  const course = submission.assessment.course;
  const user = assertCanTeachGroup(await requireOrgRole(session, course.organizationId), {
    instructorId: submission.enrollment.group?.instructorId ?? null,
    course,
  });

  const passingScore = submission.assessment.passingScore;
  const isApproved = input.score >= passingScore;
  const newStatus = isApproved ? "APPROVED" : "REJECTED";

  const updated = await prisma.submission.update({
    where: { id: submission.id },
    data: {
      score: input.score,
      feedback: input.feedback?.trim() || null,
      status: newStatus,
      gradedAt: new Date(),
    },
  });

  // Registro de Auditoría
  await recordAudit({
    actorId: user.id,
    action: "GRADE_SUBMISSION",
    target: { type: "Submission", id: updated.id },
    organizationId: course.organizationId,
    metadata: {
      score: input.score,
      status: newStatus,
      passingScore,
      enrollmentId: submission.enrollmentId,
      studentId: submission.enrollment.userId,
    },
  });

  // AC-14: Verificar si con esta aprobación se completa la matrícula
  let courseJustCompleted = false;
  if (isApproved) {
    courseJustCompleted = await checkAndCompleteCourse(submission.enrollmentId);
  }

  return {
    success: true,
    submissionId: updated.id,
    score: updated.score,
    status: updated.status,
    courseJustCompleted,
  };
}
