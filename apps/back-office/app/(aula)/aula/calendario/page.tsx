import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { getStudentAgenda } from "@/server/services/student-aula.service";
import { isStudentView } from "@/features/aula/load";
import { ListCard, PageTitle, PanelGroup } from "@/features/teacher-panel/components/panel-ui";
import { AgendaRowView, EmptyState, capitalize } from "@/features/aula/components/aula-ui";
import { relativeDay } from "@/lib/aula-format";
import { longDayTitle } from "@/lib/panel-format";
import type { AgendaItem } from "@/features/aula/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Calendario" };

const limaDay = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(d);

/** Agenda de las próximas 4 semanas: clases en vivo, plazos de tareas y apertura de bloques. */
export default async function CampusCalendarioPage() {
  const session = await getSession();
  if (!session) redirect("/ingresar?from=/aula/calendario");
  if (!(await isStudentView())) redirect("/aula");

  const now = new Date();
  const items = await getStudentAgenda(session, { now, days: 28 });

  // Plazos vencidos sin entregar van arriba; el resto, por día.
  const overdue = items.filter((i) => i.kind === "due" && new Date(i.at) < now);
  const upcoming = items.filter((i) => !overdue.includes(i));
  const days = new Map<string, AgendaItem[]>();
  for (const i of upcoming) {
    const key = limaDay(new Date(i.at));
    days.set(key, [...(days.get(key) ?? []), i]);
  }

  return (
    <>
      <PageTitle>Calendario</PageTitle>
      <p className="text-muted-foreground -mt-2 text-[14px]">
        Clases en vivo, plazos de tareas y bloques que se abren en las próximas cuatro semanas.
      </p>

      {items.length === 0 && (
        <EmptyState title="Nada en el calendario">
          No tienes clases en vivo ni plazos en las próximas cuatro semanas.
        </EmptyState>
      )}

      {overdue.length > 0 && (
        <PanelGroup title="Plazos vencidos sin entregar" aside={`${overdue.length}`}>
          <ListCard className="divide-border divide-y">
            {overdue.map((i) => (
              <AgendaRowView key={i.id} item={i} now={now} />
            ))}
          </ListCard>
        </PanelGroup>
      )}

      {[...days.entries()].map(([key, list]) => {
        const d = new Date(`${key}T12:00:00-05:00`);
        const rel = relativeDay(d, now);
        const title =
          rel === "hoy" || rel === "mañana"
            ? `${capitalize(rel)} · ${longDayTitle(d)}`
            : longDayTitle(d);
        return (
          <PanelGroup key={key} title={title} aside={`${list.length}`}>
            <ListCard className="divide-border divide-y">
              {list.map((i) => (
                <AgendaRowView key={i.id} item={i} now={now} showDay={false} />
              ))}
            </ListCard>
          </PanelGroup>
        );
      })}
    </>
  );
}
