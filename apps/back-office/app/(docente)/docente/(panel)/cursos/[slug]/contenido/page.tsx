import { requirePanelCourse } from "@/features/teacher-panel/access";
import { ContentBuilder } from "@/features/teacher-panel/components/content-builder";
import { getCourseContent } from "@/server/services/teacher-panel.service";

/** P3 · Contenido del curso (plantilla de bloques y enlaces). */
export default async function ContenidoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await requirePanelCourse(slug);
  const data = await getCourseContent(course);
  return (
    <ContentBuilder
      courseId={course.id}
      slug={course.slug}
      blockLabel={course.blockLabel}
      blocks={data.blocks}
      resourceCount={data.resourceCount}
      assessmentCount={data.assessmentCount}
      readiness={data.readiness}
      canEdit={course.canEdit}
    />
  );
}
