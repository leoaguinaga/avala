import { notFound } from "next/navigation";
import { requirePanelAccess, requirePanelCourse } from "@/features/teacher-panel/access";
import { EditionFormView } from "@/features/teacher-panel/components/edition-form";
import { getEditionForm } from "@/server/services/course-editions.service";

export const metadata = { title: "Nueva edición · Panel" };

/** D2 · Nueva edición del curso (grupo con fechas, cupos, precio y clases en vivo). */
export default async function NuevaEdicionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { access } = await requirePanelAccess();
  const course = await requirePanelCourse(slug);
  const data = await getEditionForm(access, course, null);
  if (!data) notFound();
  return <EditionFormView data={data} slug={course.slug} />;
}
