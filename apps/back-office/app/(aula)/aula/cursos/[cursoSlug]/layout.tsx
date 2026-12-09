import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, ChevronLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/avala/status-badge";
import { PageTitle, ProgressMini } from "@/features/teacher-panel/components/panel-ui";
import { OrgLine, capitalize } from "@/features/aula/components/aula-ui";
import { CourseTabs } from "@/features/aula/components/course-tabs";
import { isStudentView, loadCourseAula } from "@/features/aula/load";
import { limaDateTime } from "@/lib/dates-es";

export const dynamic = "force-dynamic";

/**
 * Aula de un curso (Figma 11): cabecera con la marca de la organización, grupo y avance, y pestañas.
 * Si la matrícula aún no está activa, muestra su estado en lugar del aula. El equipo sigue con la
 * vista legacy de la página.
 */
export default async function CourseAulaLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ cursoSlug: string }>;
}) {
  if (!(await isStudentView())) return <>{children}</>;

  const { cursoSlug } = await params;
  const access = await loadCourseAula(cursoSlug);
  if (!access) notFound();

  if (access.kind !== "granted") {
    return (
      <div className="flex flex-col gap-5">
        <BackLink />
        <div className="flex max-w-[640px] flex-col gap-4">
          <OrgLine org={access.org} />
          <PageTitle size="l">{access.title}</PageTitle>
          {access.kind === "not-enrolled" ? (
            <>
              <p className="text-muted-foreground text-[15px] leading-[1.5]">
                Aún no estás matriculado en este curso. Revisa sus grupos y fechas en la ficha del
                curso.
              </p>
              <div>
                <a href={access.courseHref} className={buttonVariants()}>
                  Ver la ficha del curso <ArrowUpRight aria-hidden className="size-4" />
                </a>
              </div>
            </>
          ) : (
            <>
              <StatusBadge
                className="self-start"
                label={access.status === "OBSERVED" ? "Pago observado" : "Pendiente de pago"}
                tone={access.status === "OBSERVED" ? "danger" : "warning"}
              />
              <p className="text-muted-foreground text-[15px] leading-[1.5]">
                {access.status === "OBSERVED"
                  ? `La organización observó tu pago${access.observedReason ? `: «${access.observedReason}».` : "."} Corrige la constancia para que confirmen tu matrícula.`
                  : `Tu aula se abre en cuanto ${access.org.name} confirme tu pago.${access.reservedUntil ? ` Tu cupo está reservado hasta el ${limaDateTime(new Date(access.reservedUntil))}.` : ""}`}
              </p>
              {access.enrollmentHref && (
                <div>
                  <a href={access.enrollmentHref} className={buttonVariants()}>
                    {access.status === "OBSERVED"
                      ? "Corregir mi pago"
                      : "Ver el estado de mi matrícula"}
                    <ArrowUpRight aria-hidden className="size-4" />
                  </a>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  const c = access.course;
  const liveCount = c.lives.filter((l) => l.state === "upcoming" || l.state === "live").length;
  const dueCount = c.assessments.filter(
    (a) => a.state === "todo" || a.state === "overdue" || a.state === "observed",
  ).length;
  const meta = [
    c.group?.name,
    c.group?.scheduleLabel,
    capitalize(c.where),
    `Docente: ${c.instructorName}`,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-5">
      <BackLink />
      <div className="flex flex-col gap-3">
        <OrgLine org={c.org} />
        <PageTitle
          size="l"
          actions={
            c.progress.total > 0 ? (
              <div className="flex flex-col items-start gap-1 sm:items-end">
                <span className="text-muted-foreground text-[12px] tabular-nums tracking-[0.01em]">
                  {c.progress.reviewed} de {c.progress.total} revisados
                </span>
                <ProgressMini value={c.progress.percent} />
              </div>
            ) : null
          }
        >
          {c.title}
        </PageTitle>
        <p className="text-muted-foreground text-[13px] leading-[1.45]">{meta.join(" · ")}</p>
      </div>
      <CourseTabs slug={c.slug} liveCount={liveCount} dueCount={dueCount} />
      {children}
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/aula/cursos"
      className="text-muted-foreground hover:text-foreground -ml-1 inline-flex items-center gap-1 self-start text-[13px]"
    >
      <ChevronLeft aria-hidden className="size-4" /> Mis cursos
    </Link>
  );
}
