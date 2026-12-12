import { notFound } from "next/navigation";
import { requirePanelAccess, requirePanelCourse } from "@/features/teacher-panel/access";
import { EditionFormView } from "@/features/teacher-panel/components/edition-form";
import { getEditionForm } from "@/server/services/course-editions.service";

export const metadata = { title: "Edición · Panel" };

/** D2 · Editar una edición (grupo) del curso. */
export default async function EdicionPage({
  params,
}: {
  params: Promise<{ slug: string; grupoId: string }>;
}) {
  const { slug, grupoId } = await params;
  const { access } = await requirePanelAccess();
  const course = await requirePanelCourse(slug);
  const data = await getEditionForm(access, course, grupoId);
  if (!data) notFound();
  return <EditionFormView key={grupoId} data={data} slug={course.slug} />;
}
