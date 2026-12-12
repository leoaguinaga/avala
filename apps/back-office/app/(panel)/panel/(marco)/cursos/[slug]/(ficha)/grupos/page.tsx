import { requirePanelAccess, requirePanelCourse } from "@/features/teacher-panel/access";
import { CourseGroupsView } from "@/features/teacher-panel/components/course-groups";
import { lastSeen } from "@/lib/panel-format";
import { isOrgAdmin } from "@/server/policies";
import { listEditions } from "@/server/services/course-editions.service";
import { ALL_GROUPS, getGroupStudents } from "@/server/services/teacher-panel.service";

/**
 * Grupos del curso. Dueños (organización o docente responsable): ediciones (D2) y alumnos con
 * invitaciones y acciones por lote (P5, P6). Docente de grupo: sus alumnos (P5d).
 */
export default async function GruposPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ grupo?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { access } = await requirePanelAccess();
  const course = await requirePanelCourse(slug);
  const owner = isOrgAdmin(access) || course.instructorId === access.user.id;
  const [data, editions] = await Promise.all([
    getGroupStudents(access, course, sp.grupo ?? (owner ? ALL_GROUPS : null)),
    owner ? listEditions(access, course) : Promise.resolve([]),
  ]);
  const now = new Date();

  return (
    <CourseGroupsView
      slug={course.slug}
      data={{
        courseId: course.id,
        courseTitle: course.title,
        slug: course.slug,
        owner: data.canInvite,
        editions,
        groups: data.groups.map((g) => ({ id: g.id, label: g.label })),
        selectedId: data.all ? ALL_GROUPS : (data.selected?.id ?? ""),
        noGroupsText:
          course._count.groups > 0
            ? "No tienes grupos asignados en este curso."
            : owner
              ? "Este curso aún no tiene grupos. Crea la primera edición para abrir la matrícula."
              : "Este curso aún no tiene grupos. La organización los crea con sus fechas.",
        students: data.students.map((s) => ({
          id: s.enrollmentId,
          kind: s.kind,
          name: s.name,
          dni: s.dni,
          email: s.email,
          state: s.state,
          progress: s.progress,
          examScore: s.examScore,
          lastSeen: s.kind === "invitation" ? "—" : lastSeen(s.lastAccessAt, now),
        })),
      }}
    />
  );
}
