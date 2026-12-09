import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import {
  Cell,
  DataTable,
  EmptyRow,
  Eyebrow,
  PageTitle,
  PanelGroup,
  PersonCell,
  Row,
  StatCard,
} from "@/features/teacher-panel/components/panel-ui";
import { PreviewButton } from "@/features/teacher-panel/components/preview-button";
import { ago, clock12, longDayTitle, weekdayName } from "@/lib/panel-format";
import { getPendientes, listPreviewGroups } from "@/server/services/teacher-panel.service";

export const metadata = { title: "Pendientes · Panel docente" };

/** P1d · Pendientes: lo que el docente tiene que hacer hoy. */
export default async function PendientesPage() {
  const { access } = await requirePanelAccess();
  const now = new Date();
  const [data, previewGroups] = await Promise.all([
    getPendientes(access, now),
    listPreviewGroups(access, now),
  ]);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Eyebrow>{longDayTitle(now)}</Eyebrow>
        <PageTitle actions={<PreviewButton groups={previewGroups} />}>Pendientes</PageTitle>
      </div>

      <div className="flex flex-col gap-3 md:flex-row">
        <StatCard
          title="Tareas por calificar"
          value={data.toGradeCount}
          foot={
            data.oldestSubmittedAt
              ? `La más antigua: ${ago(data.oldestSubmittedAt, now)}`
              : "Nada pendiente"
          }
          href="/docente/calificar"
        />
        <StatCard
          title="Sesiones en vivo esta semana"
          value={data.liveThisWeek}
          foot={
            data.nextLive
              ? `Próxima: ${weekdayName(data.nextLive)} ${clock12(data.nextLive)}`
              : "No hay más esta semana"
          }
        />
        <StatCard
          title="Alumnos sin avance"
          value={data.noProgressCount}
          foot="Más de 7 días sin entrar"
          href="/docente/alumnos?vista=sin-avance"
        />
      </div>

      <PanelGroup
        title="Tareas por calificar"
        aside={data.toGradeCount > 0 ? `${data.toGradeCount} en total` : undefined}
        action={
          data.toGradeCount > 0 ? (
            <Link
              href="/docente/calificar"
              className="text-foreground text-[12px] font-medium tracking-[0.01em] hover:underline"
            >
              Ver todas
            </Link>
          ) : null
        }
      >
        <DataTable
          minWidth="min-w-[640px]"
          head={
            <>
              <Cell head className="flex-1">
                Alumno
              </Cell>
              <Cell head className="w-[260px]">
                Tarea
              </Cell>
              <Cell head className="w-[170px]">
                Entregada
              </Cell>
              <Cell head className="w-[120px]" />
            </>
          }
        >
          {data.toGrade.length === 0 ? (
            <EmptyRow>No tienes entregas por calificar. Buen trabajo.</EmptyRow>
          ) : (
            data.toGrade.map((s) => (
              <Row key={s.id}>
                <Cell className="flex-1">
                  <PersonCell name={s.studentName} sub={s.studentDni} />
                </Cell>
                <Cell className="w-[260px]">
                  <div className="flex min-w-0 flex-col gap-0.5 leading-[1.3]">
                    <span className="text-foreground truncate text-[14px]">
                      {s.assessmentTitle}
                    </span>
                    <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
                      {s.courseTitle}
                    </span>
                  </div>
                </Cell>
                <Cell className="text-muted-foreground w-[170px] text-[14px]">
                  {ago(s.submittedAt, now)}
                </Cell>
                <Cell className="w-[120px] justify-end">
                  <Link
                    href={`/docente/calificar?entrega=${s.id}`}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                  >
                    Calificar
                  </Link>
                </Cell>
              </Row>
            ))
          )}
        </DataTable>
      </PanelGroup>
    </>
  );
}
