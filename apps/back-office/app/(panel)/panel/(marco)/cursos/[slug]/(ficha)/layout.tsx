import { StatusBadge } from "@/components/avala/status-badge";
import { requirePanelAccess, requirePanelCourse } from "@/features/teacher-panel/access";
import { CourseTabs } from "@/features/teacher-panel/components/course-tabs";
import { PublishButton } from "@/features/teacher-panel/components/publish-button";
import { Breadcrumb, PageTitle } from "@/features/teacher-panel/components/panel-ui";
import { PreviewButton } from "@/features/teacher-panel/components/preview-button";
import { COURSE_STATE_BADGE } from "@/features/teacher-panel/labels";
import { isOrgAdmin } from "@/server/policies";
import { listPreviewGroups } from "@/server/services/teacher-panel.service";

/** Cabecera común de la ficha de curso (P3, P4, P5d): ruta, título, acciones y pestañas. */
export default async function CourseLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { access } = await requirePanelAccess();
  const course = await requirePanelCourse(slug);
  const groups = (await listPreviewGroups(access)).filter((g) => g.courseSlug === course.slug);
  const state = course.archivedAt ? "archived" : course.published ? "published" : "draft";

  return (
    <>
      <div className="flex flex-col gap-3">
        <Breadcrumb
          items={[{ label: "Cursos", href: "/panel/cursos" }, { label: course.title }]}
          badge={<StatusBadge {...COURSE_STATE_BADGE[state]} />}
        />
        <PageTitle
          size="l"
          actions={
            <>
              <PreviewButton groups={groups} label="Vista previa" />
              <PublishButton
                courseId={course.id}
                published={course.published}
                canPublish={isOrgAdmin(access)}
              />
            </>
          }
        >
          {course.title}
        </PageTitle>
      </div>
      <CourseTabs slug={course.slug} org={isOrgAdmin(access)} />
      {children}
    </>
  );
}
