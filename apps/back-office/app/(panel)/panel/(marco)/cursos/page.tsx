import Link from "next/link";
import { StatusBadge } from "@/components/avala/status-badge";
import { COURSE_STATE_BADGE } from "@/features/teacher-panel/labels";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import {
  Cell,
  DataTable,
  EmptyRow,
  LinkTabs,
  PageTitle,
  PanelGroup,
  ProgressMini,
  Row,
} from "@/features/teacher-panel/components/panel-ui";
import { RowMenu } from "@/features/teacher-panel/components/row-menu";
import { listMyCourses, type CourseState } from "@/server/services/teacher-panel.service";
import { listOrgCourses } from "@/server/services/course-admin.service";
import { OrgCoursesView } from "@/features/teacher-panel/components/org-courses";
import { isOrgAdmin } from "@/server/policies";

export const metadata = { title: "Cursos · Panel" };

const TABS: { state: CourseState; label: string; param: string }[] = [
  { state: "published", label: "Publicados", param: "publicados" },
  { state: "draft", label: "Borradores", param: "borradores" },
  { state: "archived", label: "Archivados", param: "archivados" },
];

/** P2 (organización) · P2d (docente): los cursos de la organización o los del docente. */
export default async function CursosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const { access } = await requirePanelAccess();
  const { estado } = await searchParams;
  if (isOrgAdmin(access)) {
    return <OrgCoursesView data={await listOrgCourses(access)} estado={estado ?? null} />;
  }
  const courses = await listMyCourses(access);
  const tab = TABS.find((t) => t.param === estado) ?? TABS[0];
  const rows = courses.filter((c) => c.state === tab.state);

  return (
    <>
      <PageTitle>Cursos</PageTitle>
      <LinkTabs
        label="Estado del curso"
        items={TABS.map((t) => ({
          href: t.state === "published" ? "/panel/cursos" : `/panel/cursos?estado=${t.param}`,
          label: t.label,
          count: courses.filter((c) => c.state === t.state).length,
          active: t === tab,
        }))}
      />

      <PanelGroup
        title={tab.label}
        aside={`${rows.length} ${rows.length === 1 ? "curso" : "cursos"}`}
      >
        <DataTable
          minWidth="min-w-[820px]"
          head={
            <>
              <Cell head className="flex-1">
                Curso
              </Cell>
              <Cell head className="w-[110px]">
                Alumnos
              </Cell>
              <Cell head className="w-[190px]">
                Avance promedio
              </Cell>
              <Cell head className="w-[170px]">
                Certificados
              </Cell>
              <Cell head className="w-[140px]">
                Estado
              </Cell>
              <Cell head className="w-[40px]" />
            </>
          }
        >
          {rows.length === 0 ? (
            <EmptyRow>
              {tab.state === "draft"
                ? "No hay borradores. La organización crea los cursos y te los asigna."
                : tab.state === "archived"
                  ? "No hay cursos archivados."
                  : "Aún no tienes cursos publicados."}
            </EmptyRow>
          ) : (
            rows.map((c) => (
              <Row key={c.slug}>
                <Cell className="flex-1">
                  <Link
                    href={`/panel/cursos/${c.slug}/contenido`}
                    className="flex min-w-0 flex-col gap-0.5 leading-[1.3] hover:underline"
                  >
                    <span className="text-foreground truncate text-[14px] font-medium">
                      {c.title}
                    </span>
                    <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
                      {c.hours} h · {c.lessons} {c.lessons === 1 ? "recurso" : "recursos"}
                    </span>
                  </Link>
                </Cell>
                <Cell className="text-foreground w-[110px] font-mono text-[13px]">
                  {c.students}
                </Cell>
                <Cell className="w-[190px]">
                  <ProgressMini value={c.avgProgress} />
                </Cell>
                <Cell className="text-muted-foreground w-[170px] text-[14px]">
                  {c.certificates > 0 ? `${c.certificates} emitidos` : "Ninguno aún"}
                </Cell>
                <Cell className="w-[140px]">
                  <StatusBadge {...COURSE_STATE_BADGE[c.state]} />
                </Cell>
                <Cell className="w-[40px] justify-end">
                  <RowMenu
                    label={`Acciones de ${c.title}`}
                    items={[
                      { label: "Editar contenido", href: `/panel/cursos/${c.slug}/contenido` },
                      { label: "Evaluaciones", href: `/panel/cursos/${c.slug}/evaluaciones` },
                      { label: "Ver alumnos", href: `/panel/cursos/${c.slug}/grupos` },
                    ]}
                  />
                </Cell>
              </Row>
            ))
          )}
        </DataTable>
      </PanelGroup>
    </>
  );
}
