"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  FileText,
  Link2,
  PlayCircle,
  Video,
  FileCheck,
  Award,
  Radio,
} from "lucide-react";
import { toast } from "sonner";
import { ClassroomData, ClassroomLesson, ClassroomModule } from "../types";
import { toggleLessonProgressAction } from "@/features/classroom/actions";
import { StatusBadge } from "@/components/avala/status-badge";
import { buttonVariants } from "@/components/ui/button";
import {
  RESOURCE_KIND_LABEL,
  ResourceKind,
  displayHost,
  embedUrl,
  formatLiveDate,
  liveState,
  providerLabel,
} from "@/lib/resource-links";
import { cn } from "@/lib/utils";

interface ClassroomViewProps {
  initialData: ClassroomData;
  /** A dónde vuelve la flecha de la cabecera. */
  backHref?: string;
  /** Posición fija de la cabecera (debajo de la barra del aula o del aviso de vista previa). */
  stickyTopClass?: string;
  /** Texto del distintivo en modo vista previa. */
  previewLabel?: string;
}

const KIND_ICON: Record<ResourceKind, typeof Video> = {
  VIDEO: PlayCircle,
  DOCUMENT: FileText,
  LINK: Link2,
  LIVE: Video,
  RECORDING: PlayCircle,
};

/**
 * Aula por semanas: cada semana agrupa recursos que viven fuera de Avala
 * (YouTube, Drive, PDF, Zoom/Meet). El alumno abre el recurso, lo revisa
 * y lo marca; el avance del curso cuenta recursos revisados.
 */
export function ClassroomView({
  initialData,
  backHref = "/aula/cursos",
  stickyTopClass = "top-16",
  previewLabel = "Vista del docente",
}: ClassroomViewProps) {
  const [data, setData] = useState<ClassroomData>(initialData);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const isPreview = data.accessStatus === "INSTRUCTOR_PREVIEW";

  const allLessons = useMemo(() => data.modules.flatMap((m) => m.lessons), [data.modules]);

  // Semana abierta por defecto: la que contiene el primer recurso sin revisar.
  const [openWeeks, setOpenWeeks] = useState<Set<string>>(() => {
    const unlocked = initialData.modules.filter((m) => !m.locked);
    const firstPending = unlocked.find((m) => m.lessons.some((l) => !l.isCompleted));
    const target = firstPending ?? unlocked[unlocked.length - 1];
    return new Set(target ? [target.id] : []);
  });
  const [openResource, setOpenResource] = useState<string | null>(null);

  const nextLive = useMemo(() => {
    const now = new Date();
    return allLessons
      .filter((l) => l.kind === "LIVE" && l.startsAt)
      .filter((l) => liveState(l.startsAt, l.durationMin, now) !== "past")
      .sort((a, b) => new Date(a.startsAt!).getTime() - new Date(b.startsAt!).getTime())[0];
  }, [allLessons]);

  const toggleWeek = (id: string) =>
    setOpenWeeks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const setLessonCompleted = (lessonId: string, completed: boolean) =>
    setData((prev) => {
      const modules = prev.modules.map((m) => ({
        ...m,
        lessons: m.lessons.map((l) => (l.id === lessonId ? { ...l, isCompleted: completed } : l)),
      }));
      const done = modules.flatMap((m) => m.lessons).filter((l) => l.isCompleted).length;
      return {
        ...prev,
        modules,
        completedLessonsCount: done,
        progressPercent: prev.totalLessons > 0 ? Math.round((done / prev.totalLessons) * 100) : 0,
      };
    });

  const handleToggleComplete = async (lesson: ClassroomLesson) => {
    if (isPreview || pendingIds.has(lesson.id)) return;
    const completed = !lesson.isCompleted;

    // Optimista: el check cambia en el mismo frame del clic.
    setLessonCompleted(lesson.id, completed);
    setPendingIds((prev) => new Set(prev).add(lesson.id));

    const res = await toggleLessonProgressAction({
      courseSlug: data.course.slug,
      lessonId: lesson.id,
      completed,
    });

    setPendingIds((prev) => {
      const next = new Set(prev);
      next.delete(lesson.id);
      return next;
    });

    if (!res.success) {
      setLessonCompleted(lesson.id, !completed);
      toast.error(res.error || "No se pudo guardar tu avance");
      return;
    }
    if (completed && res.data?.courseJustCompleted) {
      toast.success("Completaste todos los recursos del curso.");
    }
  };

  return (
    <div className="bg-background flex min-h-screen flex-col pb-16">
      {/* Cabecera del curso */}
      <div
        className={cn(
          "border-border bg-background/85 [@media(prefers-reduced-transparency:reduce)]:bg-background sticky z-20 border-b px-4 py-3 backdrop-blur-xl sm:px-6",
          stickyTopClass,
        )}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={backHref}
              aria-label="Volver"
              className="text-muted-foreground hover:bg-muted hover:text-foreground flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] transition-colors active:scale-95"
            >
              <ChevronLeft className="size-5" />
            </Link>
            <div className="min-w-0">
              <p className="text-muted-foreground truncate text-[12px]">
                {data.course.institution ?? data.course.instructorName} · {data.course.category}
              </p>
              <h1 className="text-foreground truncate text-[15px] font-medium sm:text-[17px]">
                {data.course.title}
              </h1>
            </div>
          </div>

          {!isPreview ? (
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span className="text-muted-foreground text-[12px] tabular-nums">
                <span className="text-foreground font-medium">{data.completedLessonsCount}</span> de{" "}
                {data.totalLessons} revisados
              </span>
              <div
                role="progressbar"
                aria-valuenow={data.progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Avance del curso"
                className="bg-progress-track h-1.5 w-28 overflow-hidden rounded-full sm:w-40"
              >
                <div
                  className="bg-progress w-(--w) h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none"
                  style={{ "--w": `${data.progressPercent}%` }}
                />
              </div>
            </div>
          ) : (
            <StatusBadge label={previewLabel} tone="info" />
          )}
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-start gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Contenido por semanas */}
        <section aria-labelledby="contenido-title" className="flex flex-col gap-3">
          <h2 id="contenido-title" className="sr-only">
            Contenido del curso
          </h2>

          {data.modules.length === 0 && (
            <div className="border-border bg-card text-muted-foreground rounded-[var(--radius-xl)] border border-dashed p-8 text-center text-[14px]">
              El docente aún no publica contenido para este curso.
            </div>
          )}

          {data.modules.map((module, index) => (
            <WeekSection
              key={module.id}
              index={index}
              module={module}
              open={openWeeks.has(module.id)}
              onToggle={() => toggleWeek(module.id)}
              openResource={openResource}
              onOpenResource={(id) => setOpenResource((cur) => (cur === id ? null : id))}
              onToggleComplete={handleToggleComplete}
              pendingIds={pendingIds}
              isPreview={isPreview}
              noun={data.blockNoun ?? "Semana"}
            />
          ))}
        </section>

        {/* Columna lateral: lo que viene */}
        <aside className="flex flex-col gap-3 lg:sticky lg:top-36">
          <LiveCard lesson={nextLive} roomUrl={data.course.liveSessionUrl} />

          {data.assessments.length > 0 && (
            <div className="border-border bg-card rounded-[var(--radius-xl)] border p-4">
              <div className="flex items-start gap-3">
                <span className="bg-muted text-foreground flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)]">
                  <FileCheck className="size-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-foreground text-[14px] font-medium">Evaluación</p>
                  <p className="text-muted-foreground mt-0.5 text-[13px] leading-[1.45]">
                    {data.assessments[0].title}. Nota mínima{" "}
                    <span className="text-foreground font-mono">
                      {data.assessments[0].passingScore}/20
                    </span>
                    .
                  </p>
                </div>
              </div>
              <Link
                href="/aula/tareas"
                className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "mt-3 w-full")}
              >
                Ver o entregar
              </Link>
            </div>
          )}

          {data.enrollmentStatus === "COMPLETED" && (
            <div className="border-border bg-success-subtle rounded-[var(--radius-xl)] border p-4">
              <div className="flex items-start gap-3">
                <Award
                  className="text-success-foreground mt-0.5 size-5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-success-foreground text-[14px] font-medium">
                    Curso completado
                  </p>
                  <p className="text-success-foreground/80 mt-0.5 text-[13px]">
                    Tu certificado aparece en cuanto la institución lo emite.
                  </p>
                </div>
              </div>
              <Link
                href="/aula/certificados"
                className={cn(buttonVariants({ variant: "default", size: "sm" }), "mt-3 w-full")}
              >
                Ver mis certificados
              </Link>
            </div>
          )}

          <p className="text-muted-foreground px-1 text-[12px] leading-[1.5]">
            Los videos y materiales se abren desde donde el docente los publicó (YouTube, Drive,
            Zoom). Marca cada recurso cuando lo revises para llevar tu avance.
          </p>
        </aside>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

interface WeekSectionProps {
  index: number;
  module: ClassroomModule;
  open: boolean;
  onToggle: () => void;
  openResource: string | null;
  onOpenResource: (id: string) => void;
  onToggleComplete: (lesson: ClassroomLesson) => void;
  pendingIds: Set<string>;
  isPreview: boolean;
  noun: string;
}

const opensFmt = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  weekday: "long",
  day: "numeric",
  month: "long",
});

function WeekSection({
  index,
  module,
  open,
  onToggle,
  openResource,
  onOpenResource,
  onToggleComplete,
  pendingIds,
  isPreview,
  noun,
}: WeekSectionProps) {
  if (module.locked) {
    return (
      <div className="border-border bg-muted/60 flex items-center gap-4 rounded-[var(--radius-xl)] border px-4 py-3.5 sm:px-5">
        <span className="text-muted-foreground w-[68px] shrink-0 font-mono text-[12px]">
          {noun} {String(index + 1).padStart(2, "0")}
        </span>
        <span className="text-muted-foreground min-w-0 flex-1 truncate text-[15px] font-medium">
          {module.title}
        </span>
        <span className="text-muted-foreground shrink-0 text-[12px]">
          {module.opensAt
            ? `Se abre el ${opensFmt.format(new Date(module.opensAt))}`
            : "Aún no se abre"}
        </span>
      </div>
    );
  }

  const done = module.lessons.filter((l) => l.isCompleted).length;
  const total = module.lessons.length;
  const panelId = `semana-${module.id}`;

  return (
    <div className="border-border bg-card overflow-hidden rounded-[var(--radius-xl)] border">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="hover:bg-muted/60 active:bg-muted flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors sm:px-5"
      >
        <span className="text-muted-foreground w-[68px] shrink-0 font-mono text-[12px]">
          {noun} {String(index + 1).padStart(2, "0")}
        </span>
        <span className="text-foreground min-w-0 flex-1 truncate text-[15px] font-medium">
          {module.title}
        </span>
        {!isPreview && total > 0 && (
          <span
            className={cn(
              "hidden shrink-0 text-[12px] tabular-nums sm:inline",
              done === total ? "text-success-foreground" : "text-muted-foreground",
            )}
          >
            {done === total ? "Completa" : `${done}/${total}`}
          </span>
        )}
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "text-muted-foreground size-[18px] shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>

      {/* grid-rows 0fr→1fr: altura animable y reversible a mitad de camino */}
      <div
        id={panelId}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!open}>
          {total === 0 ? (
            <p className="border-border text-muted-foreground border-t px-5 py-4 text-[13px]">
              Sin recursos publicados para esta semana.
            </p>
          ) : (
            <ul className="divide-border border-border divide-y border-t">
              {module.lessons.map((lesson) => (
                <ResourceRow
                  key={lesson.id}
                  lesson={lesson}
                  expanded={openResource === lesson.id}
                  onExpand={() => onOpenResource(lesson.id)}
                  onToggleComplete={() => onToggleComplete(lesson)}
                  pending={pendingIds.has(lesson.id)}
                  isPreview={isPreview}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

interface ResourceRowProps {
  lesson: ClassroomLesson;
  expanded: boolean;
  onExpand: () => void;
  onToggleComplete: () => void;
  pending: boolean;
  isPreview: boolean;
}

function ResourceRow({
  lesson,
  expanded,
  onExpand,
  onToggleComplete,
  pending,
  isPreview,
}: ResourceRowProps) {
  const Icon = KIND_ICON[lesson.kind];
  const host = providerLabel(lesson.url) ?? displayHost(lesson.url);
  const embed = lesson.kind === "LIVE" ? null : embedUrl(lesson.url);
  const live = lesson.kind === "LIVE" ? liveState(lesson.startsAt, lesson.durationMin) : null;
  const expandable = Boolean(embed || lesson.description || lesson.kind === "LIVE");

  const meta: string[] = [RESOURCE_KIND_LABEL[lesson.kind]];
  if (lesson.kind === "LIVE" && lesson.startsAt) meta.push(formatLiveDate(lesson.startsAt));
  else if (host) meta.push(host);
  if (lesson.kind !== "LIVE" && lesson.durationMin > 0) meta.push(`${lesson.durationMin} min`);

  const titleContent = (
    <>
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] transition-colors",
          live === "live" ? "bg-danger-subtle text-danger-foreground" : "bg-muted text-foreground",
        )}
      >
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-foreground block truncate text-[14px] font-medium">
          {lesson.title}
        </span>
        <span className="text-muted-foreground mt-0.5 block truncate text-[12px]">
          {meta.join(" · ")}
        </span>
      </span>
      {live === "live" && <StatusBadge label="En vivo" tone="danger" />}
    </>
  );

  return (
    <li>
      <div className="flex items-center gap-2 py-2.5 pl-4 pr-3 sm:pl-5">
        {expandable ? (
          <button
            type="button"
            onClick={onExpand}
            aria-expanded={expanded}
            className="-my-1 flex min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-md)] py-1 text-left transition-transform active:scale-[0.99]"
          >
            {titleContent}
          </button>
        ) : (
          <a
            href={lesson.url ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="-my-1 flex min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-md)] py-1 text-left transition-transform active:scale-[0.99]"
          >
            {titleContent}
            <ArrowUpRight className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
          </a>
        )}

        {!isPreview && (
          <button
            type="button"
            onClick={onToggleComplete}
            disabled={pending}
            aria-pressed={lesson.isCompleted}
            aria-label={
              lesson.isCompleted
                ? `Desmarcar «${lesson.title}»`
                : `Marcar «${lesson.title}» como revisado`
            }
            className="flex size-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90 disabled:opacity-60"
          >
            <span
              className={cn(
                "flex size-[22px] items-center justify-center rounded-full border-[1.5px] transition-colors duration-150",
                lesson.isCompleted
                  ? "border-success bg-success text-white"
                  : "border-input bg-card hover:border-muted-foreground text-transparent",
              )}
            >
              <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
            </span>
          </button>
        )}
      </div>

      {expandable && (
        <div
          className={cn(
            "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div className="min-h-0 overflow-hidden" inert={!expanded}>
            <div className="flex flex-col gap-3 px-4 pb-4 sm:px-5 sm:pl-[68px]">
              {lesson.description && (
                <p className="text-muted-foreground text-[14px] leading-[1.55]">
                  {lesson.description}
                </p>
              )}

              {expanded && embed && (
                <div
                  className={cn(
                    "border-border bg-inverse overflow-hidden rounded-[var(--radius-lg)] border",
                    lesson.kind === "VIDEO" ? "aspect-video" : "aspect-[4/3] sm:aspect-[16/10]",
                  )}
                >
                  <iframe
                    src={embed}
                    title={lesson.title}
                    loading="lazy"
                    className="size-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )}

              {lesson.kind === "LIVE" && (
                <p className="text-muted-foreground text-[13px]">
                  {live === "past"
                    ? "Esta clase ya pasó. Si el docente subió la grabación, aparecerá como un recurso más de la semana."
                    : live === "live"
                      ? "La clase está en curso. Entra con tu nombre completo para que el docente registre tu asistencia."
                      : lesson.startsAt
                        ? `Empieza el ${formatLiveDate(lesson.startsAt)}. Puedes entrar 15 minutos antes.`
                        : "El docente aún no define la fecha."}
                </p>
              )}

              {lesson.url && (
                <div className="flex flex-wrap gap-2">
                  <a
                    href={lesson.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      buttonVariants({
                        variant:
                          lesson.kind === "LIVE" && live === "live" ? "default" : "secondary",
                        size: "sm",
                      }),
                      lesson.kind === "LIVE" && live === "past" && "pointer-events-none opacity-50",
                    )}
                  >
                    {lesson.kind === "LIVE"
                      ? "Unirse a la clase"
                      : `Abrir en ${host ?? "una pestaña nueva"}`}
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

/* -------------------------------------------------------------------------- */

function LiveCard({
  lesson,
  roomUrl,
}: {
  lesson: ClassroomLesson | undefined;
  roomUrl: string | null;
}) {
  if (!lesson && !roomUrl) return null;

  const state = lesson ? liveState(lesson.startsAt, lesson.durationMin) : null;
  const url = lesson?.url ?? roomUrl;

  return (
    <div className="border-border bg-card rounded-[var(--radius-xl)] border p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-[12px]">
          {lesson ? "Próxima clase en vivo" : "Sala de clases del curso"}
        </p>
        {state === "live" && (
          <span className="text-danger-foreground inline-flex items-center gap-1.5 text-[12px] font-medium">
            <Radio className="size-3.5 motion-safe:animate-pulse" aria-hidden="true" />
            En vivo
          </span>
        )}
      </div>
      {lesson && (
        <>
          <p className="text-foreground mt-1.5 text-[15px] font-medium leading-[1.35]">
            {lesson.title}
          </p>
          {lesson.startsAt && (
            <p className="text-muted-foreground mt-0.5 font-mono text-[12px]">
              {formatLiveDate(lesson.startsAt)}
            </p>
          )}
        </>
      )}
      {!lesson && roomUrl && (
        <p className="text-muted-foreground mt-1.5 font-mono text-[12px]">
          {providerLabel(roomUrl)}
        </p>
      )}
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: state === "live" ? "default" : "secondary", size: "sm" }),
            "mt-3 w-full",
          )}
        >
          {state === "live" ? "Unirse ahora" : `Abrir ${providerLabel(url) ?? "sala"}`}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
