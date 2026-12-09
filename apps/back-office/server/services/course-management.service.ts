import "server-only";

import { prisma } from "@/server/db";
import { recordAudit } from "@/server/audit";
import {
  SessionContext,
  ORG_ADMIN_ROLES,
  assertCanEditCourse,
  assertOrgAdmin,
  AuthorizationError,
} from "@/server/policies";
import { requireOrgRole } from "@/server/org-access";
import crypto from "crypto";
import type { LessonKind } from "@prisma/client";

export interface CreateCourseInput {
  title: string;
  category: string;
  level: string;
  hours: number;
  summary?: string;
  coverUrl?: string;
  published?: boolean;
}

export interface UpdateCourseInput {
  title?: string;
  category?: string;
  level?: string;
  hours?: number;
  summary?: string;
  coverUrl?: string;
  published?: boolean;
}

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
  return base || "curso-tecnico";
}

/**
 * Crea un curso en la organización (solo OWNER/ADMIN; plan 004 §1). El dueño del contenido es
 * `instructorId` si se indica (debe ser docente de la organización); si no, quien lo crea.
 */
export async function createCourse(
  session: SessionContext | null | undefined,
  organizationId: string,
  input: CreateCourseInput & { instructorId?: string },
) {
  const access = await requireOrgRole(session, organizationId, ORG_ADMIN_ROLES);
  const user = access.user;
  const instructorId = input.instructorId ?? user.id;
  if (instructorId !== user.id) {
    const teacher = await prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId: instructorId } },
      select: { role: true },
    });
    if (!teacher || teacher.role === "STUDENT") {
      throw new AuthorizationError("El docente elegido no es parte del equipo", 400);
    }
  }

  if (!input.title || input.title.trim().length < 5) {
    throw new AuthorizationError("El título del curso debe tener al menos 5 caracteres", 400);
  }

  let slug = slugify(input.title);
  const existingWithSlug = await prisma.course.findUnique({ where: { slug } });
  if (existingWithSlug) {
    slug = `${slug}-${crypto.randomBytes(3).toString("hex")}`;
  }

  const course = await prisma.course.create({
    data: {
      slug,
      title: input.title.trim(),
      category: input.category.trim() || "Operaciones Técnicas",
      level: input.level || "Intermedio",
      hours: Math.max(1, input.hours || 40),
      summary: input.summary?.trim() || "Programa de certificación técnica especializada.",
      coverUrl: input.coverUrl?.trim() || "/images/courses/course-default.svg",
      published: Boolean(input.published),
      instructorId,
      organizationId,
      modules: {
        create: [
          {
            title: "Presentación del curso",
            order: 1,
          },
        ],
      },
      assessments: {
        create: [
          {
            title: "Evaluación Práctica del Programa",
            description: "Presenta tu reporte técnico de campo para obtener la acreditación.",
            passingScore: 14,
          },
        ],
      },
    },
    include: {
      modules: { include: { lessons: true } },
      assessments: true,
    },
  });

  // Registro de Auditoría
  await recordAudit({
    actorId: user.id,
    action: "CREATE_COURSE",
    target: { type: "Course", id: course.id },
    organizationId,
    metadata: {
      title: course.title,
      slug: course.slug,
      published: course.published,
    },
  });

  return course;
}

/**
 * Publicar o despublicar curso (AC-18). Es una decisión de la organización (precio, grupos, catálogo):
 * solo OWNER/ADMIN. Si published pasa a true, el curso se vuelve visible en el sitio público.
 */
export async function toggleCoursePublish(
  session: SessionContext | null | undefined,
  courseId: string,
) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      instructorId: true,
      organizationId: true,
      published: true,
      title: true,
      slug: true,
    },
  });

  if (!course) {
    throw new AuthorizationError("Curso no encontrado", 404);
  }

  const access = await requireOrgRole(session, course.organizationId, ORG_ADMIN_ROLES);
  assertOrgAdmin(access, course.organizationId);

  const updated = await prisma.course.update({
    where: { id: courseId },
    data: { published: !course.published },
    include: {
      organization: { select: { slug: true } },
    },
  });

  await recordAudit({
    actorId: access.user.id,
    action: updated.published ? "PUBLISH_COURSE" : "UNPUBLISH_COURSE",
    target: { type: "Course", id: updated.id },
    organizationId: course.organizationId,
    metadata: {
      published: updated.published,
      slug: updated.slug,
    },
  });

  return updated;
}

/**
 * Agregar módulo a un curso del instructor.
 */
export async function addModuleToCourse(
  session: SessionContext | null | undefined,
  courseId: string,
  title: string,
) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: { modules: { orderBy: { order: "desc" }, take: 1 } },
  });

  if (!course) {
    throw new AuthorizationError("Curso no encontrado", 404);
  }

  assertCanEditCourse(await requireOrgRole(session, course.organizationId), course);

  const nextOrder = (course.modules[0]?.order || 0) + 1;

  return await prisma.module.create({
    data: {
      courseId,
      title: title.trim(),
      order: nextOrder,
    },
  });
}

export interface LessonInput {
  title: string;
  kind: LessonKind;
  url?: string;
  description?: string;
  /** ISO; obligatorio solo para clases en vivo. */
  startsAt?: string;
  durationMin?: number;
}

/**
 * Agregar un recurso (enlace externo) a una semana.
 * Avala no aloja video: el docente pega el enlace de YouTube, Drive o Zoom.
 */
export async function addLessonToModule(
  session: SessionContext | null | undefined,
  moduleId: string,
  input: LessonInput,
) {
  const moduleRecord = await prisma.module.findUnique({
    where: { id: moduleId },
    include: {
      course: { select: { instructorId: true, organizationId: true } },
      lessons: { orderBy: { order: "desc" }, take: 1 },
    },
  });

  if (!moduleRecord) {
    throw new AuthorizationError("Módulo no encontrado", 404);
  }

  assertCanEditCourse(
    await requireOrgRole(session, moduleRecord.course.organizationId),
    moduleRecord.course,
  );

  const nextOrder = (moduleRecord.lessons[0]?.order || 0) + 1;

  if (!["VIDEO", "DOCUMENT", "LINK", "LIVE", "RECORDING"].includes(input.kind)) {
    throw new AuthorizationError("Tipo de recurso no válido", 400);
  }

  const url = input.url?.trim() || null;
  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error();
    } catch {
      throw new AuthorizationError("El enlace no es válido. Debe empezar con https://", 400);
    }
  }

  let startsAt: Date | null = null;
  if (input.kind === "LIVE") {
    if (!input.startsAt || Number.isNaN(Date.parse(input.startsAt))) {
      throw new AuthorizationError("Indica la fecha y hora de la clase en vivo", 400);
    }
    startsAt = new Date(input.startsAt);
  }

  return await prisma.lesson.create({
    data: {
      moduleId,
      title: input.title.trim(),
      kind: input.kind,
      url,
      description: input.description?.trim() || null,
      startsAt,
      durationMin: Math.max(0, Math.round(input.durationMin || 0)),
      order: nextOrder,
    },
  });
}

/**
 * Eliminar lección.
 */
export async function deleteLessonFromModule(
  session: SessionContext | null | undefined,
  lessonId: string,
) {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      module: {
        include: {
          course: { select: { instructorId: true, organizationId: true } },
        },
      },
    },
  });

  if (!lesson) {
    throw new AuthorizationError("Lección no encontrada", 404);
  }

  const user = assertCanEditCourse(
    await requireOrgRole(session, lesson.module.course.organizationId),
    lesson.module.course,
  );

  const deleted = await prisma.lesson.delete({
    where: { id: lessonId },
  });

  await recordAudit({
    actorId: user.id,
    action: "DELETE_LESSON",
    target: { type: "Lesson", id: lesson.id },
    organizationId: lesson.module.course.organizationId,
    metadata: {
      courseId: lesson.module.courseId,
      moduleId: lesson.moduleId,
      title: lesson.title,
      kind: lesson.kind,
    },
  });

  return deleted;
}
