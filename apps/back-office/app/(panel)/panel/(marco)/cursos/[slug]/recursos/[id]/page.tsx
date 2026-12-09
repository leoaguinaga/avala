import { notFound } from "next/navigation";
import { requirePanelAccess, requirePanelCourse } from "@/features/teacher-panel/access";
import { ResourceEditor } from "@/features/teacher-panel/components/resource-editor";
import { getResourceEditor, listPreviewGroups } from "@/server/services/teacher-panel.service";

/** P3r · Editar recurso: enlace, descripción enriquecida, material adjunto y preguntas de repaso. */
export default async function RecursoPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const { access } = await requirePanelAccess();
  const course = await requirePanelCourse(slug);
  const [data, groups] = await Promise.all([
    getResourceEditor(course, id),
    listPreviewGroups(access),
  ]);
  if (!data) notFound();
  return (
    <ResourceEditor
      slug={course.slug}
      data={data}
      groups={groups.filter((g) => g.courseSlug === course.slug)}
    />
  );
}
