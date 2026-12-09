import { getSession } from "@/server/auth";
import { getActiveOrgAccess } from "@/server/org-access";
import { isOrgStaff, staffCourseScope } from "@/server/policies";
import { redirect } from "next/navigation";
import { listStudentCourses } from "@/server/services/student-aula.service";
import { PageTitle, PanelGroup } from "@/features/teacher-panel/components/panel-ui";
import { CourseCardView, EmptyState } from "@/features/aula/components/aula-ui";
import { buttonVariants } from "@/components/ui/button";
import {
  InstructorCoursesView,
  InstructorCourseItem,
} from "@/features/courses-management/components/instructor-courses-view";
import { prisma } from "@/server/db";
import { siteHref } from "@/lib/site-url";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mis cursos" };

export default async function CampusCursosPage() {
  const session = await getSession();

  if (!session) {
    redirect("/ingresar?from=/aula/cursos");
  }

  const access = await getActiveOrgAccess(session);

  // 1. Alumno (plan 005): tarjetas por matrícula, con la marca de cada organización
  if (!access || !isOrgStaff(access)) {
    const cards = await listStudentCourses(session);
    const current = cards.filter((c) => c.state !== "finished");
    const finished = cards.filter((c) => c.state === "finished");
    return (
      <>
        <PageTitle
          actions={
            <a
              href={siteHref("/cursos")}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Ver más cursos
            </a>
          }
        >
          Mis cursos
        </PageTitle>
        {cards.length === 0 ? (
          <EmptyState title="Aún no tienes cursos">
            Cuando te matricules y la organización confirme tu pago, tu curso aparecerá aquí.
          </EmptyState>
        ) : (
          <>
            {current.length > 0 && (
              <PanelGroup title="En curso" aside={`${current.length}`}>
                <div className="grid gap-[5px] md:grid-cols-2 2xl:grid-cols-3">
                  {current.map((c) => (
                    <CourseCardView key={c.slug} card={c} />
                  ))}
                </div>
              </PanelGroup>
            )}
            {finished.length > 0 && (
              <PanelGroup title="Finalizados" aside={`${finished.length}`}>
                <div className="grid gap-[5px] md:grid-cols-2 2xl:grid-cols-3">
                  {finished.map((c) => (
                    <CourseCardView key={c.slug} card={c} />
                  ))}
                </div>
              </PanelGroup>
            )}
          </>
        )}
      </>
    );
  }

  // 2. Equipo: la organización ve todos sus cursos; el docente, los suyos y los de sus grupos
  const instructorCourses = await prisma.course.findMany({
    where: staffCourseScope(access),
    include: {
      modules: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
          },
        },
      },
      enrollments: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const formattedCourses: InstructorCourseItem[] = instructorCourses.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    category: c.category,
    level: c.level,
    hours: c.hours,
    summary: c.summary,
    coverUrl: c.coverUrl,
    published: c.published,
    modules: c.modules.map((m) => ({
      id: m.id,
      title: m.title,
      order: m.order,
      lessons: m.lessons.map((l) => ({
        id: l.id,
        title: l.title,
        order: l.order,
        durationMin: l.durationMin,
        kind: l.kind,
        url: l.url,
        startsAt: l.startsAt ? l.startsAt.toISOString() : null,
      })),
    })),
    activeStudentsCount: c.enrollments.filter(
      (e) => e.status === "ACTIVE" || e.status === "COMPLETED",
    ).length,
  }));

  return <InstructorCoursesView initialCourses={formattedCourses} />;
}
