import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import { GradeForm } from "@/features/teacher-panel/components/grade-form";
import {
  Breadcrumb,
  ListCard,
  PageTitle,
  PanelGroup,
} from "@/features/teacher-panel/components/panel-ui";
import { ago } from "@/lib/panel-format";
import { displayHost, providerLabel } from "@/lib/resource-links";
import { cn } from "@/lib/utils";
import { getGradingQueue } from "@/server/services/teacher-panel.service";

export const metadata = { title: "Calificar · Panel docente" };

/** P7 · Calificar: cola de entregas a la izquierda y la entrega abierta a la derecha. */
export default async function CalificarPage({
  searchParams,
}: {
  searchParams: Promise<{ entrega?: string }>;
}) {
  const { access } = await requirePanelAccess();
  const { entrega } = await searchParams;
  const { queue, detail, position } = await getGradingQueue(access, entrega ?? null);
  const now = new Date();
  const nextId =
    position >= 0
      ? (queue[position + 1]?.id ?? (position > 0 ? queue[0]?.id : null))
      : queue[0]?.id;

  return (
    <>
      <div className="flex flex-col gap-3">
        <Breadcrumb items={[{ label: "Pendientes", href: "/docente" }, { label: "Calificar" }]} />
        <PageTitle size="l">Calificar</PageTitle>
      </div>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <PanelGroup
          title="Por calificar"
          aside={queue.length}
          className="lg:sticky lg:top-4 lg:w-[300px] lg:shrink-0"
        >
          <ListCard className="divide-border divide-y">
            {queue.length === 0 ? (
              <p className="text-muted-foreground px-4 py-6 text-center text-[14px]">
                No hay entregas pendientes.
              </p>
            ) : (
              queue.map((s) => (
                <Link
                  key={s.id}
                  href={`/docente/calificar?entrega=${s.id}`}
                  aria-current={detail?.id === s.id ? "page" : undefined}
                  className={cn(
                    "flex flex-col gap-0.5 px-4 py-3 leading-[1.3] transition-colors",
                    detail?.id === s.id ? "bg-muted" : "hover:bg-muted/60",
                  )}
                >
                  <span className="text-foreground truncate text-[14px] font-medium">
                    {s.studentName}
                  </span>
                  <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
                    {s.assessmentTitle} · {ago(s.submittedAt, now)}
                  </span>
                </Link>
              ))
            )}
          </ListCard>
        </PanelGroup>

        {detail ? (
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <PanelGroup
              title={detail.assessmentTitle}
              aside={`${detail.courseTitle} · entregada ${ago(detail.submittedAt, now)}`}
            >
              <ListCard className="flex flex-col gap-4 p-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
                    Alumno
                  </span>
                  <span className="text-foreground text-[15px] font-medium">
                    {detail.studentName}
                  </span>
                </div>
                {detail.links.length > 0 && (
                  <div className="flex flex-col gap-2">
                    {detail.links.map((url) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-muted hover:bg-accent flex items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2.5 transition-colors"
                      >
                        <ExternalLink aria-hidden className="text-foreground size-4 shrink-0" />
                        <span className="flex min-w-0 flex-1 flex-col leading-[1.3]">
                          <span className="text-foreground truncate text-[14px] font-medium">
                            {providerLabel(url) ?? "Enlace"}
                          </span>
                          <span className="text-muted-foreground truncate font-mono text-[12px]">
                            {displayHost(url)}
                          </span>
                        </span>
                        <span className="text-muted-foreground shrink-0 text-[12px]">
                          Abre en pestaña nueva
                        </span>
                      </a>
                    ))}
                  </div>
                )}
                {detail.text && (
                  <p className="text-foreground whitespace-pre-line text-[15px] leading-[1.55]">
                    {detail.text}
                  </p>
                )}
              </ListCard>
            </PanelGroup>

            <GradeForm
              key={detail.id}
              submissionId={detail.id}
              firstName={detail.studentFirstName}
              passingScore={detail.passingScore}
              nextHref={
                nextId && nextId !== detail.id ? `/docente/calificar?entrega=${nextId}` : "/docente"
              }
            />
          </div>
        ) : (
          <div className="text-muted-foreground flex min-w-0 flex-1 items-center justify-center rounded-[var(--radius-lg)] border border-dashed px-4 py-16 text-center text-[14px]">
            {queue.length === 0
              ? "Todo calificado. Las nuevas entregas aparecerán aquí."
              : "Elige una entrega de la lista."}
          </div>
        )}
      </div>
    </>
  );
}
