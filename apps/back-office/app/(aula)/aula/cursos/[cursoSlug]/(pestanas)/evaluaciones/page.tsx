import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/avala/status-badge";
import { PanelGroup } from "@/features/teacher-panel/components/panel-ui";
import { isStudentView, loadCourseAula } from "@/features/aula/load";
import { TaskSubmit } from "@/features/aula/components/task-submit";
import { ASSESSMENT_KIND_LABEL, ASSESSMENT_STATE_BADGE } from "@/features/aula/labels";
import { dueLabel } from "@/lib/aula-format";
import { limaDateTime } from "@/lib/dates-es";
import { cn } from "@/lib/utils";
import type { AulaAssessment } from "@/features/aula/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Evaluaciones" };

/** Evaluaciones y tareas: plazo, estado, nota sobre 20 y entrega. */
export default async function EvaluacionesPage({
  params,
}: {
  params: Promise<{ cursoSlug: string }>;
}) {
  const { cursoSlug } = await params;
  if (!(await isStudentView())) redirect(`/aula/cursos/${cursoSlug}`);
  const access = await loadCourseAula(cursoSlug);
  if (access?.kind !== "granted") return null;
  const c = access.course;
  const now = new Date();

  const tasks = c.assessments.filter((a) => a.kind === "TASK");
  const quizzes = c.assessments.filter((a) => a.kind === "QUIZ");
  const exam = c.assessments.filter((a) => a.kind === "EXAM");

  if (c.assessments.length === 0) {
    return (
      <p className="bg-popover border-border text-muted-foreground rounded-[var(--radius-md)] border border-dashed px-5 py-8 text-center text-[14px]">
        Este curso aún no tiene evaluaciones.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {tasks.length > 0 && (
        <PanelGroup title="Tareas" aside={`${tasks.length}`}>
          <div className="flex flex-col gap-[5px]">
            {tasks.map((a) => (
              <AssessmentCard
                key={a.id}
                a={a}
                now={now}
                enrollmentId={c.enrollmentId}
                noun={c.blockNoun.one}
              />
            ))}
          </div>
        </PanelGroup>
      )}
      {quizzes.length > 0 && (
        <PanelGroup title="Quizzes" aside={`${quizzes.length}`}>
          <div className="flex flex-col gap-[5px]">
            {quizzes.map((a) => (
              <AssessmentCard
                key={a.id}
                a={a}
                now={now}
                enrollmentId={c.enrollmentId}
                noun={c.blockNoun.one}
              />
            ))}
          </div>
        </PanelGroup>
      )}
      {exam.length > 0 && (
        <PanelGroup title="Examen final">
          <div className="flex flex-col gap-[5px]">
            {exam.map((a) => (
              <AssessmentCard
                key={a.id}
                a={a}
                now={now}
                enrollmentId={c.enrollmentId}
                noun={c.blockNoun.one}
              />
            ))}
          </div>
        </PanelGroup>
      )}
    </div>
  );
}

function AssessmentCard({
  a,
  now,
  enrollmentId,
  noun,
}: {
  a: AulaAssessment;
  now: Date;
  enrollmentId: string;
  noun: string;
}) {
  const badge = ASSESSMENT_STATE_BADGE[a.state];
  const sub = a.submission;
  const due = a.dueAt ? new Date(a.dueAt) : null;
  const meta = [
    ASSESSMENT_KIND_LABEL[a.kind],
    a.blockTitle ? `${noun}: ${a.blockTitle}` : null,
    `nota mínima ${a.passingScore}/20`,
    a.kind === "TASK" ? (a.required ? "obligatoria" : "opcional") : null,
  ].filter(Boolean);

  return (
    <article
      id={a.id}
      className="bg-popover border-border target:ring-ring flex scroll-mt-6 flex-col gap-3 rounded-[var(--radius-md)] border p-4 target:ring-2 sm:p-5"
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 basis-[240px] flex-col gap-1">
          <h3 className="text-foreground text-[16px] font-medium leading-[1.3]">{a.title}</h3>
          <p className="text-muted-foreground text-[12px] tracking-[0.01em]">{meta.join(" · ")}</p>
        </div>
        {sub?.score != null && (
          <span
            className={cn(
              "font-mono text-[20px] tabular-nums",
              a.state === "approved" ? "text-success-foreground" : "text-danger-foreground",
            )}
          >
            {sub.score}
            <span className="text-muted-foreground text-[13px]">/20</span>
          </span>
        )}
        <StatusBadge label={badge.label} tone={badge.tone} />
      </div>

      {a.description && (
        <p className="text-muted-foreground whitespace-pre-line text-[14px] leading-[1.55]">
          {a.description}
        </p>
      )}

      {a.kind === "TASK" && due && a.state !== "approved" && (
        <p
          className={cn(
            "text-[13px]",
            a.state === "overdue" ? "text-warning-foreground" : "text-muted-foreground",
          )}
        >
          {dueLabel(due, now)} a las 11:59 p. m.
          {a.state === "overdue" && " · Aún puedes entregarla; el docente decide si la acepta."}
        </p>
      )}

      {a.state === "locked" && (
        <p className="text-muted-foreground text-[13px]">Se habilita cuando se abra su bloque.</p>
      )}
      {a.state === "unavailable" && (
        <p className="text-muted-foreground text-[13px]">
          {a.kind === "EXAM" ? "El examen" : "Este quiz"} aún no está disponible para rendir en el
          aula. Tu docente te avisará cuando se habilite.
        </p>
      )}

      {sub && (
        <div className="bg-muted flex flex-col gap-1.5 rounded-[var(--radius-sm)] px-3 py-2.5">
          <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
            Entregaste el {limaDateTime(new Date(sub.submittedAt))}
          </p>
          <SubmissionContent value={sub.contentUrlOrText} />
          {sub.feedback && (
            <p className="text-foreground text-[13px] leading-[1.5]">
              <span className="font-medium">Comentario del docente:</span> {sub.feedback}
            </p>
          )}
        </div>
      )}

      {a.canSubmit && (
        <TaskSubmit enrollmentId={enrollmentId} assessmentId={a.id} hasSubmission={!!sub} />
      )}
    </article>
  );
}

function SubmissionContent({ value }: { value: string }) {
  const isUrl = /^https?:\/\/\S+$/i.test(value.trim());
  return isUrl ? (
    <a
      href={value.trim()}
      target="_blank"
      rel="noopener noreferrer"
      className="text-foreground break-all text-[13px] underline underline-offset-4"
    >
      {value.trim()}
    </a>
  ) : (
    <p className="text-foreground whitespace-pre-line text-[13px] leading-[1.5]">{value}</p>
  );
}
