"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { togglePublishCourseAction } from "@/features/courses-management/actions";

/**
 * Publicar / despublicar. Solo la organización publica (plan 004 §1); el docente ve el botón
 * deshabilitado con la explicación.
 */
export function PublishButton({
  courseId,
  published,
  canPublish,
}: {
  courseId: string;
  published: boolean;
  canPublish: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  if (!canPublish) {
    return (
      <Button disabled title="La organización publica el curso cuando esté listo">
        {published ? "Publicado" : "Publicar"}
      </Button>
    );
  }

  return (
    <Button
      variant={published ? "secondary" : "default"}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await togglePublishCourseAction(courseId);
          if (!res.success) {
            toast.error(res.error ?? "No se pudo cambiar la publicación");
            return;
          }
          toast.success(published ? "Curso despublicado" : "Curso publicado");
          router.refresh();
        })
      }
    >
      {published ? "Despublicar" : "Publicar"}
    </Button>
  );
}
