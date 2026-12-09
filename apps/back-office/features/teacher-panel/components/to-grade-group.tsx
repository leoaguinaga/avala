import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { ago } from "@/lib/panel-format";
import type { PendingSubmissionRow } from "@/server/services/teacher-panel.service";
import { Cell, DataTable, EmptyRow, PanelGroup, PersonCell, Row } from "./panel-ui";

export const TO_GRADE_MIN_WIDTH = "min-w-[640px]";
/** Alto fijo de la cabecera: con o sin «Ver todas» mide lo mismo (y el skeleton también). */
export const TO_GRADE_HEADER = "min-h-[60px] py-2";

export function ToGradeHead() {
  return (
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
  );
}

export function SeeAllLink({ href }: { href: string }) {
  return (
    <Link href={href} className={buttonVariants({ variant: "secondary" })}>
      Ver todas
    </Link>
  );
}

/** «Tareas por calificar» de Pendientes (docente y organización). */
export function ToGradeGroup({
  rows,
  count,
  now,
}: {
  rows: PendingSubmissionRow[];
  count: number;
  now: Date;
}) {
  return (
    <PanelGroup
      title="Tareas por calificar"
      headerClassName={TO_GRADE_HEADER}
      aside={count > 0 ? `${count}` : undefined}
      action={count > 0 ? <SeeAllLink href="/panel/calificar" /> : null}
    >
      <DataTable minWidth={TO_GRADE_MIN_WIDTH} head={<ToGradeHead />}>
        {rows.length === 0 ? (
          <EmptyRow>No tienes entregas por calificar. Buen trabajo.</EmptyRow>
        ) : (
          rows.map((s) => (
            <Row key={s.id}>
              <Cell className="flex-1">
                <PersonCell name={s.studentName} sub={s.studentDni} />
              </Cell>
              <Cell className="w-[260px]">
                <div className="flex min-w-0 flex-col gap-0.5 leading-[1.3]">
                  <span className="text-foreground truncate text-[14px]">{s.assessmentTitle}</span>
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
                  href={`/panel/calificar?entrega=${s.id}`}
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
  );
}
