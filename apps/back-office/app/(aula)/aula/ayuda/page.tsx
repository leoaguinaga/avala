import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { getStudentHelp } from "@/server/services/student-aula.service";
import { isStudentView } from "@/features/aula/load";
import { AskForm } from "@/features/aula/components/ask-form";
import { EmptyState } from "@/features/aula/components/aula-ui";
import { ListCard, PageTitle, PanelGroup } from "@/features/teacher-panel/components/panel-ui";
import { StatusBadge } from "@/components/avala/status-badge";
import { ago } from "@/lib/panel-format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ayuda" };

const TOPIC: Record<string, string> = {
  CONTENT: "Contenido",
  PAYMENT: "Pago",
  CERTIFICATE: "Certificado",
  OTHER: "Otro",
};

/** Ayuda del aula (A17): preguntar al docente o a la organización y ver las respuestas. */
export default async function AyudaPage() {
  const session = await getSession();
  if (!session) redirect("/ingresar?from=/aula/ayuda");
  if (!(await isStudentView())) redirect("/aula/mesa-de-ayuda");

  const now = new Date();
  const data = await getStudentHelp(session);

  return (
    <>
      <PageTitle>Ayuda</PageTitle>
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <PanelGroup
            title="Mis preguntas"
            aside={data.questions.length > 0 ? `${data.questions.length}` : undefined}
          >
            {data.questions.length === 0 ? (
              <EmptyState title="Aún no has preguntado nada">
                Tus preguntas y sus respuestas aparecerán aquí.
              </EmptyState>
            ) : (
              <ListCard className="divide-border divide-y">
                {data.questions.map((q) => (
                  <article key={q.id} className="flex flex-col gap-2 px-4 py-4">
                    <div className="flex flex-wrap items-start gap-2">
                      <div className="flex min-w-0 flex-1 basis-[220px] flex-col gap-0.5">
                        <h3 className="text-foreground text-[14px] font-medium leading-[1.35]">
                          {q.subject}
                        </h3>
                        <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
                          {[
                            TOPIC[q.category],
                            q.courseTitle ?? "Soporte de Avala",
                            ago(new Date(q.createdAt), now),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <StatusBadge
                        label={
                          q.status === "answered"
                            ? "Respondida"
                            : q.status === "closed"
                              ? "Cerrada"
                              : "Esperando respuesta"
                        }
                        tone={
                          q.status === "answered"
                            ? "success"
                            : q.status === "closed"
                              ? "neutral"
                              : "warning"
                        }
                      />
                    </div>
                    <p className="text-muted-foreground whitespace-pre-line text-[13px] leading-[1.5]">
                      {q.message}
                    </p>
                    {q.answer && (
                      <div className="bg-muted rounded-[var(--radius-sm)] px-3 py-2.5">
                        <p className="text-muted-foreground pb-1 text-[12px] tracking-[0.01em]">
                          Respuesta{q.orgName ? ` de ${q.orgName}` : ""}
                          {q.answeredAt ? ` · ${ago(new Date(q.answeredAt), now)}` : ""}
                        </p>
                        <p className="text-foreground whitespace-pre-line text-[14px] leading-[1.5]">
                          {q.answer}
                        </p>
                      </div>
                    )}
                  </article>
                ))}
              </ListCard>
            )}
          </PanelGroup>
        </div>
        <div className="flex flex-col gap-3 xl:w-[400px] xl:shrink-0">
          <PanelGroup title="Hacer una pregunta">
            <ListCard>
              <AskForm courses={data.courses} />
            </ListCard>
          </PanelGroup>
          <p className="text-muted-foreground px-2 text-[12px] leading-[1.4] tracking-[0.01em]">
            ¿Problemas con tu cuenta o para ingresar? Abre Mi cuenta · Obtener ayuda para escribir a
            Soporte de Avala.
          </p>
        </div>
      </div>
    </>
  );
}
