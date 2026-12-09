import { getSession } from "@/server/auth";
import { redirect } from "next/navigation";
import { getAssignmentsForUser } from "@/server/services/assignment.service";
import { listStudentTasks } from "@/server/services/student-aula.service";
import { AssignmentsView } from "@/features/assignments/components/assignments-view";
import { isStudentView } from "@/features/aula/load";
import { ListCard, PageTitle, PanelGroup } from "@/features/teacher-panel/components/panel-ui";
import { EmptyState, TaskRowView } from "@/features/aula/components/aula-ui";
import type { TaskRow } from "@/features/aula/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tareas" };

export default async function CampusTareasPage() {
  const session = await getSession();
  if (!session) redirect("/ingresar?from=/aula/tareas");

  if (!(await isStudentView())) {
    const { role, studentAssignments, instructorSubmissions } =
      await getAssignmentsForUser(session);
    return (
      <AssignmentsView
        role={role}
        studentAssignments={studentAssignments}
        instructorSubmissions={instructorSubmissions}
      />
    );
  }

  const now = new Date();
  const tasks = await listStudentTasks(session, now);
  const groups: { title: string; rows: TaskRow[] }[] = [
    {
      title: "Por entregar",
      rows: tasks.filter(
        (t) => t.state === "todo" || t.state === "overdue" || t.state === "observed",
      ),
    },
    { title: "En revisión", rows: tasks.filter((t) => t.state === "submitted") },
    { title: "Próximas", rows: tasks.filter((t) => t.state === "locked") },
    {
      title: "Calificadas",
      rows: tasks.filter((t) => t.state === "approved").reverse(),
    },
    { title: "Por habilitar en el aula", rows: tasks.filter((t) => t.state === "unavailable") },
  ];

  return (
    <>
      <PageTitle>Tareas</PageTitle>
      {tasks.length === 0 ? (
        <EmptyState title="No tienes tareas">
          Cuando tus docentes publiquen tareas o evaluaciones, aparecerán aquí con su plazo.
        </EmptyState>
      ) : (
        groups
          .filter((g) => g.rows.length > 0 || g.title === "Por entregar")
          .map((g) => (
            <PanelGroup key={g.title} title={g.title} aside={`${g.rows.length}`}>
              <ListCard className="divide-border divide-y">
                {g.rows.length === 0 ? (
                  <p className="text-muted-foreground px-4 py-6 text-[14px]">Estás al día.</p>
                ) : (
                  g.rows.map((t) => <TaskRowView key={t.id} task={t} now={now} />)
                )}
              </ListCard>
            </PanelGroup>
          ))
      )}
    </>
  );
}
