"use server";

import { actionErrorMessage } from "@/server/log";
import { z } from "zod";
import { getSession } from "@/server/auth";
import { getActiveOrganizationId } from "@/server/org-context";
import { revalidatePath } from "next/cache";
import {
  createCourse,
  toggleCoursePublish,
  addModuleToCourse,
  addLessonToModule,
  deleteLessonFromModule,
  type LessonInput,
} from "@/server/services/course-management.service";

const CreateCourseSchema = z.object({
  title: z.string().min(5, "El título debe tener al menos 5 caracteres"),
  category: z.string().min(2, "Categoría requerida"),
  level: z.string().min(2, "Nivel requerido"),
  hours: z.number().min(1, "Las horas deben ser al menos 1"),
  summary: z.string().optional(),
  coverUrl: z.string().optional(),
  published: z.boolean().optional(),
});

export async function createCourseAction(input: z.infer<typeof CreateCourseSchema>) {
  try {
    const validated = CreateCourseSchema.parse(input);
    const session = await getSession();

    if (!session) {
      return { success: false, error: "Debes iniciar sesión" };
    }
    const organizationId = await getActiveOrganizationId();
    if (!organizationId) {
      return { success: false, error: "Elige una organización para crear el curso" };
    }

    const course = await createCourse(session, organizationId, validated);

    revalidatePath("/aula/cursos");
    revalidatePath("/cursos");

    return { success: true, data: course };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage("cursos", err, "Error al crear curso"),
    };
  }
}

export async function togglePublishCourseAction(courseId: string) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Debes iniciar sesión como instructor" };
    }

    const updated = await toggleCoursePublish(session, courseId);

    revalidatePath("/aula/cursos");
    revalidatePath("/cursos");
    revalidatePath(`/aula/cursos/${updated.slug}`);
    revalidatePath(`/cursos/${updated.slug}`);
    if ("organization" in updated && updated.organization?.slug) {
      revalidatePath(`/o/${updated.organization.slug}`);
      revalidatePath(`/o/${updated.organization.slug}/cursos/${updated.slug}`);
    }

    return { success: true, data: updated };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage("cursos", err, "Error al cambiar estado de publicación"),
    };
  }
}

export async function addModuleAction(courseId: string, title: string) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "No autorizado" };
    }

    const moduleRecord = await addModuleToCourse(session, courseId, title);
    revalidatePath("/aula/cursos");

    return { success: true, data: moduleRecord };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage("cursos", err, "Error al agregar módulo"),
    };
  }
}

export async function addLessonAction(moduleId: string, input: LessonInput) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "No autorizado" };
    }

    const lesson = await addLessonToModule(session, moduleId, input);
    revalidatePath("/aula/cursos");

    return { success: true, data: lesson };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage("cursos", err, "Error al agregar lección"),
    };
  }
}

export async function deleteLessonAction(lessonId: string) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "No autorizado" };
    }

    await deleteLessonFromModule(session, lessonId);
    revalidatePath("/aula/cursos");

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage("cursos", err, "Error al eliminar lección"),
    };
  }
}
