import { requirePanelAccess, requirePanelCourse } from "@/features/teacher-panel/access";
import { CourseInfoForm } from "@/features/teacher-panel/components/course-info-form";
import { isOrgAdmin } from "@/server/policies";
import { getCourseInfo } from "@/server/services/course-admin.service";
import { ListCard, PanelGroup } from "@/features/teacher-panel/components/panel-ui";
import { SummaryEditor } from "@/features/teacher-panel/components/summary-editor";

/**
 * Información del curso. La organización edita todo (P3i); el docente ve los datos comerciales y
 * edita la descripción.
 */
export default async function InformacionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { access } = await requirePanelAccess();
  const course = await requirePanelCourse(slug);
  if (isOrgAdmin(access)) return <CourseInfoForm data={await getCourseInfo(access, course)} />;

  const facts: [string, string][] = [
    ["Categoría", course.category || "Sin categoría"],
    ["Nivel", course.level || "—"],
    ["Horas certificables", `${course.hours} h`],
    ["Modalidad", course.modality || "—"],
    ["Precio", course.pricePen != null ? `S/ ${Number(course.pricePen).toFixed(2)}` : "Sin precio"],
    ["Docente del contenido", course.instructor?.name ?? "Sin asignar"],
  ];

  return (
    <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
      <PanelGroup title="Descripción" className="xl:flex-1">
        <ListCard className="p-4">
          <SummaryEditor
            courseId={course.id}
            initial={course.summary ?? ""}
            canEdit={course.canEdit}
          />
        </ListCard>
      </PanelGroup>

      <PanelGroup
        title="Datos del curso"
        aside="Los define la organización"
        className="xl:w-[340px]"
      >
        <ListCard>
          <dl className="divide-border divide-y">
            {facts.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-muted-foreground text-[14px]">{k}</dt>
                <dd className="text-foreground text-right text-[14px] font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </ListCard>
      </PanelGroup>
    </div>
  );
}
