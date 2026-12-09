import { StatusBadge } from "@/components/avala/status-badge";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import {
  Cell,
  DataTable,
  EmptyRow,
  LinkTabs,
  PageTitle,
  PanelGroup,
  PersonCell,
  Row,
} from "@/features/teacher-panel/components/panel-ui";
import { STUDENT_STATE_BADGE } from "@/features/teacher-panel/labels";
import { shortSeen } from "@/lib/panel-format";
import { listMyStudents } from "@/server/services/teacher-panel.service";

export const metadata = { title: "Alumnos · Panel docente" };

/** P16d · Alumnos de todos sus grupos. Búsqueda por nombre o los 4 últimos del DNI. */
export default async function AlumnosPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string; q?: string }>;
}) {
  const { access } = await requirePanelAccess();
  const sp = await searchParams;
  const now = new Date();
  const data = await listMyStudents(access, now);
  const onlyStale = sp.vista === "sin-avance";
  const q = (sp.q ?? "").trim().toLowerCase();

  const rows = data.rows.filter(
    (r) =>
      (!onlyStale || data.noProgress.has(r.enrollmentId)) &&
      (!q ||
        r.name.toLowerCase().includes(q) ||
        r.dni.toLowerCase().includes(q) ||
        (r.courseTitle ?? "").toLowerCase().includes(q)),
  );
  const qs = q ? `&q=${encodeURIComponent(sp.q ?? "")}` : "";

  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground text-[14px] leading-[1.45]">
          {data.rows.length} {data.rows.length === 1 ? "alumno" : "alumnos"} en {data.groupCount}{" "}
          {data.groupCount === 1 ? "grupo" : "grupos"} de {data.courseCount}{" "}
          {data.courseCount === 1 ? "curso" : "cursos"}
        </p>
        <PageTitle>Alumnos</PageTitle>
      </div>

      <LinkTabs
        label="Vista"
        items={[
          {
            href: `/docente/alumnos${qs ? `?${qs.slice(1)}` : ""}`,
            label: "Todos",
            count: data.rows.length,
            active: !onlyStale,
          },
          {
            href: `/docente/alumnos?vista=sin-avance${qs}`,
            label: "Sin avance",
            count: data.noProgress.size,
            active: onlyStale,
          },
        ]}
      />

      <PanelGroup
        title={q ? `Resultados para «${sp.q}»` : onlyStale ? "Más de 7 días sin entrar" : "Todos"}
        aside={`${rows.length}`}
      >
        <DataTable
          minWidth="min-w-[780px]"
          head={
            <>
              <Cell head className="flex-1">
                Alumno
              </Cell>
              <Cell head className="w-[240px]">
                Curso y grupo
              </Cell>
              <Cell head className="w-[80px]">
                Nota
              </Cell>
              <Cell head className="w-[120px]">
                Último acceso
              </Cell>
              <Cell head className="w-[120px]">
                Estado
              </Cell>
            </>
          }
        >
          {rows.length === 0 ? (
            <EmptyRow>
              {q
                ? "Nadie coincide con la búsqueda."
                : onlyStale
                  ? "Todos tus alumnos entraron esta semana."
                  : "Aún no tienes alumnos con pago confirmado."}
            </EmptyRow>
          ) : (
            rows.map((r) => (
              <Row key={r.enrollmentId}>
                <Cell className="flex-1">
                  <PersonCell name={r.name} sub={r.dni} />
                </Cell>
                <Cell className="w-[240px]">
                  <PersonCell
                    name={r.courseTitle ?? ""}
                    sub={r.groupName ?? "Sin grupo"}
                    mono={false}
                  />
                </Cell>
                <Cell className="text-foreground w-[80px] font-mono text-[13px]">
                  {r.grade != null ? r.grade : "—"}
                </Cell>
                <Cell className="text-muted-foreground w-[120px] text-[14px]">
                  {shortSeen(r.lastAccessAt, now)}
                </Cell>
                <Cell className="w-[120px]">
                  <StatusBadge {...STUDENT_STATE_BADGE[r.state]} />
                </Cell>
              </Row>
            ))
          )}
        </DataTable>
      </PanelGroup>
    </>
  );
}
