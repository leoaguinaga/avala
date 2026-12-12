"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Paperclip,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileText,
  Link2,
  Lock,
  PlayCircle,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/avala/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { RESOURCE_KIND_LABEL, type ResourceKind } from "@/lib/resource-links";
import { shortRange } from "@/lib/dates-es";
import { cn } from "@/lib/utils";
import { RichView } from "@/components/rich/rich-view";
import { reportResourceAction, setReviewedAction } from "../actions";
import { ReviewQuiz } from "./review-quiz";
import { ASSESSMENT_KIND_LABEL, ASSESSMENT_STATE_BADGE } from "../labels";
import type { AulaAssessment, AulaBlock, AulaCourse, AulaResource, AulaSession } from "../types";

const KIND_ICON: Record<ResourceKind, typeof Video> = {
  VIDEO: PlayCircle,
  DOCUMENT: FileText,
  LINK: Link2,
  LIVE: Video,
  RECORDING: PlayCircle,
};

const opensFmt = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  weekday: "long",
  day: "numeric",
  month: "long",
});

/**
 * Contenido por bloques (Figma 11). El bloque actual se abre; los futuros aparecen cerrados con su
 * fecha. Cada recurso es un enlace externo: YouTube, Vimeo y Drive se ven con el reproductor del
 * proveedor; lo demás (OneDrive, webs) abre en pestaña nueva. «Revisado» es una guía para el alumno.
 */
export function CourseContent({ course }: { course: AulaCourse }) {
  const [blocks, setBlocks] = useState(course.blocks);
  const [open, setOpen] = useState<Set<string>>(() => {
    const current = course.blocks.find((b) => b.state === "current");
    const firstPending = course.blocks.find(
      (b) => b.state !== "upcoming" && b.resources.some((r) => !r.reviewed),
    );
    const target = current ?? firstPending ?? course.blocks.find((b) => b.state !== "upcoming");
    return new Set(target ? [target.id] : []);
  });
  const [expanded, setExpanded] = useState<string | null>(null);

  const setReviewed = (id: string, reviewed: boolean) =>
    setBlocks((prev) =>
      prev.map((b) => ({
        ...b,
        resources: b.resources.map((r) => (r.id === id ? { ...r, reviewed } : r)),
      })),
    );

  const toggleReviewed = async (r: AulaResource) => {
    const next = !r.reviewed;
    setReviewed(r.id, next); // optimista
    const res = await setReviewedAction(course.slug, r.id, next);
    if (!res.success) {
      setReviewed(r.id, !next);
      toast.error(res.error);
    }
  };

  if (blocks.length === 0) {
    return (
      <p className="bg-popover border-border text-muted-foreground rounded-[var(--radius-md)] border border-dashed px-5 py-8 text-center text-[14px]">
        El docente aún no publica contenido para este curso.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {course.certificate.missing.length > 0 && course.enrollmentStatus !== "COMPLETED" && (
        <Link
          href={`/aula/cursos/${course.slug}/notas`}
          className="bg-muted text-muted-foreground hover:text-foreground rounded-[var(--radius-md)] px-4 py-2.5 text-[13px] leading-[1.45] transition-colors"
        >
          Para tu certificado te falta:{" "}
          <span className="text-foreground">
            {course.certificate.missing.slice(0, 3).join(", ")}
            {course.certificate.missing.length > 3
              ? ` y ${course.certificate.missing.length - 3} más`
              : ""}
          </span>
        </Link>
      )}

      {blocks.map((b) => (
        <BlockCard
          key={b.id}
          block={b}
          noun={course.blockNoun.one}
          slug={course.slug}
          sessions={course.sessions.filter((x) => x.blockId === b.id)}
          open={open.has(b.id)}
          onToggle={() =>
            setOpen((prev) => {
              const n = new Set(prev);
              if (n.has(b.id)) n.delete(b.id);
              else n.add(b.id);
              return n;
            })
          }
          expanded={expanded}
          onExpand={(id) => setExpanded((cur) => (cur === id ? null : id))}
          onToggleReviewed={toggleReviewed}
        />
      ))}

      <p className="text-muted-foreground px-1 pt-1 text-[12px] leading-[1.5] tracking-[0.01em]">
        Los videos y materiales se abren desde donde el docente los publicó (YouTube, Drive, Zoom).
        Marca cada recurso cuando lo revises para llevar tu avance.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function BlockCard({
  block,
  noun,
  slug,
  sessions,
  open,
  onToggle,
  expanded,
  onExpand,
  onToggleReviewed,
}: {
  block: AulaBlock;
  noun: string;
  slug: string;
  sessions: AulaSession[];
  open: boolean;
  onToggle: () => void;
  expanded: string | null;
  onExpand: (id: string) => void;
  onToggleReviewed: (r: AulaResource) => void;
}) {
  const label = `${noun} ${String(block.index + 1).padStart(2, "0")}`;
  const range =
    block.opensAt && block.closesAt
      ? shortRange(new Date(block.opensAt), new Date(block.closesAt))
      : null;

  if (block.state === "upcoming") {
    return (
      <div className="bg-muted/60 border-border flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[var(--radius-md)] border px-4 py-3.5 sm:px-5">
        <span className="text-muted-foreground w-[78px] shrink-0 font-mono text-[12px]">
          {label}
        </span>
        <span className="text-muted-foreground min-w-0 flex-1 truncate text-[15px] font-medium">
          {block.title}
        </span>
        <span className="text-muted-foreground inline-flex shrink-0 items-center gap-1.5 text-[12px]">
          <Lock aria-hidden className="size-3.5" />
          {block.opensAt
            ? `Se abre el ${opensFmt.format(new Date(block.opensAt))}`
            : "Aún no se abre"}
        </span>
      </div>
    );
  }

  const total = block.resources.length;
  const done = block.resources.filter((r) => r.reviewed).length;
  const panelId = `bloque-${block.id}`;

  return (
    <div
      className={cn(
        "bg-popover overflow-hidden rounded-[var(--radius-md)] border",
        block.state === "current" ? "border-foreground/40" : "border-border",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="hover:bg-muted/60 flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 text-left transition-colors sm:px-5"
      >
        <span className="text-muted-foreground w-[78px] shrink-0 font-mono text-[12px]">
          {label}
        </span>
        <span className="text-foreground min-w-0 flex-1 basis-[160px] truncate text-[15px] font-medium">
          {block.title}
        </span>
        {block.state === "current" && (
          <StatusBadge label={`Esta ${noun.toLowerCase()}`} tone="info" />
        )}
        {range && (
          <span className="text-muted-foreground hidden text-[12px] sm:inline">{range}</span>
        )}
        {total > 0 && (
          <span
            className={cn(
              "shrink-0 text-[12px] tabular-nums",
              done === total ? "text-success-foreground" : "text-muted-foreground",
            )}
          >
            {done === total ? "Revisado" : `${done}/${total}`}
          </span>
        )}
        <ChevronDown
          aria-hidden
          className={cn(
            "text-muted-foreground size-[18px] shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>

      <div
        id={panelId}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!open}>
          {total === 0 && block.assessments.length === 0 ? (
            <p className="border-border text-muted-foreground border-t px-5 py-4 text-[13px]">
              Sin recursos publicados en este bloque.
            </p>
          ) : (
            <ul className="divide-border border-border divide-y border-t">
              {sessions.map((x) => (
                <li key={x.id}>
                  <Link
                    href={`/aula/cursos/${slug}/sesion/${x.n}`}
                    className="bg-muted/40 hover:bg-muted flex items-center gap-3 py-2.5 pl-4 pr-4 transition-colors sm:pl-5"
                  >
                    <span className="text-muted-foreground w-[78px] shrink-0 font-mono text-[12px]">
                      {sessions.length > 1 ? `Sesión ${x.indexInBlock + 1}` : "Sesión"}
                    </span>
                    <span className="text-foreground min-w-0 flex-1 truncate text-[14px] font-medium">
                      {sessions.length > 1
                        ? x.title
                        : `Ver ${noun.toLowerCase()} ${noun.toLowerCase() === "módulo" ? "completo" : "completa"}`}
                    </span>
                    <span className="text-muted-foreground shrink-0 text-[12px]">
                      {x.lessonIds.length} {x.lessonIds.length === 1 ? "material" : "materiales"}
                    </span>
                    <ChevronRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
                  </Link>
                </li>
              ))}
              {block.resources.map((r) => (
                <ResourceRow
                  key={r.id}
                  resource={r}
                  slug={slug}
                  expanded={expanded === r.id}
                  onExpand={() => onExpand(r.id)}
                  onToggleReviewed={() => onToggleReviewed(r)}
                />
              ))}
              {block.assessments.map((a) => (
                <AssessmentLine key={a.id} a={a} slug={slug} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function ResourceRow({
  resource: r,
  slug,
  expanded,
  onExpand,
  onToggleReviewed,
}: {
  resource: AulaResource;
  slug: string;
  expanded: boolean;
  onExpand: () => void;
  onToggleReviewed: () => void;
}) {
  const Icon = KIND_ICON[r.kind];
  const expandable = Boolean(r.embed || r.body || r.attachments.length || r.questions.length);
  const meta = [
    RESOURCE_KIND_LABEL[r.kind],
    r.provider,
    r.durationMin > 0 ? `${r.durationMin} min` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const head = (
    <>
      <span className="bg-muted text-foreground flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)]">
        <Icon aria-hidden className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-foreground block truncate text-[14px] font-medium">{r.title}</span>
        <span className="text-muted-foreground mt-0.5 block truncate text-[12px]">{meta}</span>
      </span>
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
            className="-my-1 flex min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-sm)] py-1 text-left"
          >
            {head}
          </button>
        ) : (
          <a
            href={r.url ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="-my-1 flex min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-sm)] py-1 text-left"
          >
            {head}
            <ArrowUpRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
          </a>
        )}
        <button
          type="button"
          onClick={onToggleReviewed}
          aria-pressed={r.reviewed}
          aria-label={r.reviewed ? `Desmarcar «${r.title}»` : `Marcar «${r.title}» como revisado`}
          className="flex size-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90"
        >
          <span
            className={cn(
              "flex size-[22px] items-center justify-center rounded-full border-[1.5px] transition-colors duration-150",
              r.reviewed
                ? "border-success bg-success text-white"
                : "border-input bg-card hover:border-muted-foreground text-transparent",
            )}
          >
            <Check className="size-3.5" strokeWidth={3} aria-hidden />
          </span>
        </button>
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
              {expanded && r.embed && (
                <div
                  className={cn(
                    "border-border overflow-hidden rounded-[var(--radius-md)] border bg-black",
                    r.kind === "VIDEO" || r.kind === "RECORDING"
                      ? "aspect-video"
                      : "aspect-[4/3] sm:aspect-[16/10]",
                  )}
                >
                  <iframe
                    src={r.embed}
                    title={r.title}
                    loading="lazy"
                    className="size-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {r.url && (
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                  >
                    Abrir en {r.provider ?? "una pestaña nueva"}
                    <ArrowUpRight aria-hidden className="size-4" />
                  </a>
                )}
                {r.mayBePrivate && <ReportButton slug={slug} lessonId={r.id} />}
              </div>
              {r.body && <RichView doc={r.body} className="max-w-[68ch]" />}
              {r.attachments.length > 0 && (
                <section aria-label="Material adjunto" className="flex flex-col gap-1.5">
                  <h3 className="text-muted-foreground text-[12px] font-medium tracking-[0.01em]">
                    Material adjunto
                  </h3>
                  <ul className="border-border divide-border divide-y overflow-hidden rounded-[var(--radius-md)] border">
                    {r.attachments.map((a) => (
                      <li key={a.id}>
                        <a
                          href={a.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:bg-muted/60 flex items-center gap-3 px-3 py-2.5 transition-colors"
                        >
                          <span className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-[8px]">
                            <Paperclip aria-hidden className="text-foreground size-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="text-foreground block truncate text-[14px]">
                              {a.title}
                            </span>
                            {a.provider && (
                              <span className="text-muted-foreground block truncate text-[12px]">
                                {a.provider}
                              </span>
                            )}
                          </span>
                          <ArrowUpRight
                            aria-hidden
                            className="text-muted-foreground size-4 shrink-0"
                          />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {r.questions.length > 0 && <ReviewQuiz lessonId={r.id} questions={r.questions} />}
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

/** Drive privado: el alumno avisa al docente con un clic (crea una pregunta en Ayuda). */
function ReportButton({ slug, lessonId }: { slug: string; lessonId: string }) {
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();
  if (sent) {
    return (
      <span className="text-muted-foreground text-[13px]">
        Avisamos al docente. Verás su respuesta en Ayuda.
      </span>
    );
  }
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await reportResourceAction(slug, lessonId);
          if (!res.success) return void toast.error(res.error);
          setSent(true);
        })
      }
      className="text-muted-foreground hover:text-foreground text-[13px] underline-offset-4 hover:underline disabled:opacity-60"
    >
      ¿No carga o pide permiso? Avisar al docente
    </button>
  );
}

function AssessmentLine({ a, slug }: { a: AulaAssessment; slug: string }) {
  const badge = ASSESSMENT_STATE_BADGE[a.state];
  return (
    <li>
      <Link
        href={`/aula/cursos/${slug}/evaluaciones#${a.id}`}
        className="hover:bg-muted/60 flex items-center gap-3 py-3 pl-4 pr-4 transition-colors sm:pl-5"
      >
        <span className="bg-muted text-foreground flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)]">
          <ClipboardList aria-hidden className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-foreground block truncate text-[14px] font-medium">{a.title}</span>
          <span className="text-muted-foreground mt-0.5 block truncate text-[12px]">
            {ASSESSMENT_KIND_LABEL[a.kind]} · nota mínima {a.passingScore}/20
            {a.kind === "TASK" && !a.required ? " · opcional" : ""}
          </span>
        </span>
        <StatusBadge label={badge.label} tone={badge.tone} />
      </Link>
    </li>
  );
}
