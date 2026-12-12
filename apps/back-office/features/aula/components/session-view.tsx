"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  Clock,
  FileText,
  Info,
  Link2,
  Lock,
  Paperclip,
  PlayCircle,
  Upload,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/avala/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Bone, InlineBone, LoadingStatus, TextBone, widthAt } from "@/components/ui/skeleton";
import { RichView } from "@/components/rich/rich-view";
import { RESOURCE_KIND_LABEL, type ResourceKind } from "@/lib/resource-links";
import { sessionQuizUnlocked } from "@/lib/aula-sessions";
import { cn } from "@/lib/utils";
import { Breadcrumb, ListCard, PanelGroup } from "@/features/teacher-panel/components/panel-ui";
import { setReviewedAction } from "../actions";
import type { SessionNeighbor, SessionPageData } from "../session-data";
import type { AulaResource } from "../types";
import { ReviewQuiz, useReviewAnswered } from "./review-quiz";

/**
 * Plan 006 · Página de una sesión (Figma 11 · S1–S3, SM1): todo lo de la sesión en una página.
 * Cada material se marca como visto y abre su repaso; el quiz se abre con todos los materiales vistos.
 * «Desmarcar» no vuelve a cerrar un repaso ya respondido. Con `data = null` es su propio skeleton.
 */

const KIND_ICON: Record<ResourceKind, typeof Video> = {
  VIDEO: PlayCircle,
  DOCUMENT: FileText,
  LINK: Link2,
  LIVE: Video,
  RECORDING: PlayCircle,
};

const opensFmt = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  weekday: "short",
  day: "numeric",
});
const dueFmt = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  weekday: "short",
  day: "numeric",
  month: "short",
});
const liveFmt = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const clean = (s: string) => s.replace(/\./g, "").replace(/ de /g, " ");
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Sin datos: materiales típicos de una sesión. */
const TYPICAL_MATERIALS = 3;

function meta(r: AulaResource) {
  return [
    r.provider,
    RESOURCE_KIND_LABEL[r.kind],
    r.durationMin > 0 ? `${r.durationMin} min` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function SessionView({
  data,
  slug,
  courseTitleHint,
}: {
  data: SessionPageData | null;
  slug: string;
  /** Skeleton: título del curso ya conocido por la barra lateral (CLAUDE.md, 1:1). */
  courseTitleHint?: string;
}) {
  const [reviewed, setReviewedMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries((data?.materials ?? []).map((m) => [m.id, m.reviewed])),
  );
  const materials = data?.materials.map((m) => ({ ...m, reviewed: reviewed[m.id] ?? m.reviewed }));
  const seen = materials?.filter((m) => m.reviewed).length ?? 0;
  const total = materials?.length ?? 0;
  const unlocked = materials ? sessionQuizUnlocked(materials) : false;

  async function toggle(m: AulaResource) {
    if (!data) return;
    const next = !m.reviewed;
    setReviewedMap((s) => ({ ...s, [m.id]: next })); // optimista
    const res = await setReviewedAction(data.slug, m.id, next);
    if (!res.success) {
      setReviewedMap((s) => ({ ...s, [m.id]: !next }));
      toast.error(res.error);
    }
  }

  const index = (
    <SessionIndex data={data} materials={materials ?? null} seen={seen} unlocked={unlocked} />
  );

  return (
    <div className="flex flex-col gap-5 pb-20 lg:pb-0">
      {!data && <LoadingStatus />}
      <Breadcrumb
        items={[
          { label: "Mi aprendizaje", href: "/aula/cursos" },
          {
            label: data?.courseTitle ?? courseTitleHint ?? <InlineBone w="9em" />,
            href: `/aula/cursos/${slug}`,
          },
          { label: data?.blockLabel ?? <InlineBone w="4em" /> },
        ]}
      />
      <div data-sk="session-header" className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="flex min-w-[min(100%,280px)] flex-1 flex-col gap-1">
          <p className="text-muted-foreground text-[13px] leading-[1.45]">
            {data?.eyebrow ?? <TextBone w="16em" />}
          </p>
          <h1 className="text-foreground text-[26px] font-light leading-[1.15] tracking-[-0.02em] sm:text-[30px]">
            {data?.session.title ?? <InlineBone w="10em" />}
          </h1>
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <NeighborButtons data={data} slug={slug} />
        </div>
      </div>

      {/* Mobile: el índice pasa arriba, colapsado (SM1). */}
      <details className="bg-muted border-border group rounded-[var(--radius-lg)] border lg:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-[14px] font-medium">
          <span className="flex-1">En esta sesión</span>
          <span className="text-muted-foreground text-[12px] font-normal tracking-[0.01em]">
            {data ? `${seen} de ${total} vistos` : <InlineBone w="5em" />}
          </span>
          <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-[5px] pb-[5px]">{index}</div>
      </details>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {data?.locked ? (
            <ListCard className="text-muted-foreground flex items-center gap-3 p-5 text-[14px]">
              <Lock aria-hidden className="size-4 shrink-0" />
              Esta sesión se abre el{" "}
              {data.opensAt ? clean(opensFmt.format(new Date(data.opensAt))) : "próximamente"}.
            </ListCard>
          ) : materials ? (
            materials.length === 0 && data!.quizzes.length === 0 && data!.tasks.length === 0 ? (
              <ListCard className="text-muted-foreground p-5 text-[14px]">
                El docente aún no publica materiales para esta sesión.
              </ListCard>
            ) : (
              materials.map((m, i) => (
                <MaterialCard
                  key={m.id}
                  material={m}
                  index={i}
                  total={total}
                  onToggle={() => toggle(m)}
                />
              ))
            )
          ) : (
            range(TYPICAL_MATERIALS).map((i) => (
              <MaterialBone key={i} i={i} total={TYPICAL_MATERIALS} />
            ))
          )}

          {data && !data.locked && data.tasks.length > 0 && (
            <PanelGroup
              title={data.tasks.length === 1 ? "Tarea de la sesión" : "Tareas de la sesión"}
            >
              <ListCard className="divide-border flex flex-col divide-y">
                {data.tasks.map((t) => (
                  <Link
                    key={t.id}
                    href={`/aula/cursos/${data.slug}/evaluaciones#${t.id}`}
                    className="hover:bg-muted/60 flex min-h-[60px] items-center gap-3 px-4 py-2.5 transition-colors"
                  >
                    <Upload aria-hidden className="text-muted-foreground size-4 shrink-0" />
                    <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                      <span className="text-foreground truncate text-[14px] font-medium">
                        {t.title}
                      </span>
                      <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
                        {t.dueAt ? `Vence ${clean(dueFmt.format(new Date(t.dueAt)))}` : "Sin fecha"}
                        {t.required ? " · obligatoria" : " · opcional"}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
                  </Link>
                ))}
              </ListCard>
            </PanelGroup>
          )}

          {(data ? !data.locked && data.quizzes.length > 0 : true) && (
            <PanelGroup
              title={
                data
                  ? data.quizzes.length === 1
                    ? "Quiz de la sesión"
                    : "Evaluaciones de la sesión"
                  : "Quiz de la sesión"
              }
              aside={data ? "cuenta para tu nota" : undefined}
            >
              <ListCard className="divide-border flex flex-col divide-y">
                {data ? (
                  data.quizzes.map((q) => (
                    <div key={q.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      {unlocked ? (
                        <CircleHelp aria-hidden className="text-foreground size-5 shrink-0" />
                      ) : (
                        <Lock aria-hidden className="text-foreground size-5 shrink-0" />
                      )}
                      <span className="flex min-w-[200px] flex-1 flex-col leading-[1.4]">
                        <span className="text-foreground text-[14px] font-medium">
                          {unlocked
                            ? total > 0
                              ? `Ya viste ${total === 1 ? "el material" : `los ${total} materiales`}: ${q.title} está abierto`
                              : q.title
                            : `Se abre cuando marques como ${total === 1 ? "visto el material" : `vistos los ${total} materiales`}`}
                        </span>
                        <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
                          {unlocked
                            ? `${q.title} · nota mínima ${q.passingScore}`
                            : `Llevas ${seen} de ${total}`}
                        </span>
                      </span>
                      {unlocked ? (
                        <Link
                          href={`/aula/cursos/${data.slug}/evaluaciones#${q.id}`}
                          className={buttonVariants()}
                        >
                          <ChevronRight aria-hidden className="size-4" />
                          Empezar quiz
                        </Link>
                      ) : (
                        <Button variant="secondary" disabled>
                          <Lock aria-hidden className="size-4" />
                          Empezar quiz
                        </Button>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <Lock aria-hidden className="text-foreground size-5 shrink-0" />
                    <span className="flex min-w-[200px] flex-1 flex-col leading-[1.4]">
                      <TextBone className="text-[14px]" w="70%" />
                      <TextBone className="text-[12px]" w="30%" />
                    </span>
                    <Bone className="h-11 w-[140px] rounded-[var(--radius-sm)]" />
                  </div>
                )}
              </ListCard>
            </PanelGroup>
          )}
        </div>

        <aside className="hidden w-[300px] shrink-0 flex-col gap-3 lg:sticky lg:top-4 lg:flex">
          {index}
          <p className="bg-muted text-muted-foreground flex gap-2 rounded-[var(--radius-md)] px-3 py-2.5 text-[12px] leading-[1.45] tracking-[0.01em]">
            <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            Marcar un material como visto abre su repaso (no cuenta para tu nota); con todos vistos
            se abre el quiz.
          </p>
        </aside>
      </div>

      {/* Mobile: anterior / siguiente abajo (SM1). */}
      <nav
        aria-label="Sesiones"
        className="bg-card border-border fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t p-3 lg:hidden"
      >
        <NeighborButtons data={data} slug={slug} stretch />
      </nav>
    </div>
  );
}

function NeighborButtons({
  data,
  slug,
  stretch,
}: {
  data: SessionPageData | null;
  slug: string;
  stretch?: boolean;
}) {
  const button = (nb: SessionNeighbor | null, dir: "prev" | "next") => {
    if (!data)
      return (
        <Bone className={cn("h-11 rounded-[var(--radius-sm)]", stretch ? "flex-1" : "w-[120px]")} />
      );
    if (!nb) return null;
    const cls = cn(buttonVariants({ variant: "secondary" }), stretch && "flex-1");
    if (nb.locked) {
      return (
        <span aria-disabled className={cn(cls, "pointer-events-none opacity-50")}>
          <Lock aria-hidden className="size-4" />
          {nb.label}
          {nb.opensAt ? ` · se abre el ${clean(opensFmt.format(new Date(nb.opensAt)))}` : ""}
        </span>
      );
    }
    return (
      <Link href={`/aula/cursos/${slug}/sesion/${nb.n}`} className={cls}>
        {dir === "prev" && <ChevronLeft aria-hidden className="size-4" />}
        {nb.label}
        {dir === "next" && <ChevronRight aria-hidden className="size-4" />}
      </Link>
    );
  };
  return (
    <>
      {button(data?.prev ?? null, "prev")}
      {button(data?.next ?? null, "next")}
    </>
  );
}

function SessionIndex({
  data,
  materials,
  seen,
  unlocked,
}: {
  data: SessionPageData | null;
  materials: AulaResource[] | null;
  seen: number;
  unlocked: boolean;
}) {
  return (
    <PanelGroup
      title="En esta sesión"
      aside={materials ? `${seen} de ${materials.length} vistos` : <InlineBone w="5em" />}
    >
      <ListCard className="divide-border flex flex-col divide-y">
        {data && materials ? (
          <>
            {materials.map((m) => {
              const Icon = KIND_ICON[m.kind];
              return (
                <a
                  key={m.id}
                  href={`#material-${m.id}`}
                  className="hover:bg-muted/60 flex items-start gap-3 px-3 py-2.5"
                >
                  {m.reviewed ? (
                    <CircleCheck
                      aria-label="Visto"
                      className="text-success mt-0.5 size-4 shrink-0"
                    />
                  ) : (
                    <span
                      aria-label="Sin ver"
                      className="border-input mt-0.5 size-4 shrink-0 rounded-full border-[1.5px]"
                    />
                  )}
                  <Icon aria-hidden className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                  <span className="flex min-w-0 flex-1 flex-col leading-[1.35]">
                    <span
                      className={cn(
                        "text-[13px]",
                        m.reviewed ? "text-muted-foreground" : "text-foreground",
                      )}
                    >
                      {m.title}
                    </span>
                    <span className="text-muted-foreground truncate text-[11px] tracking-[0.01em]">
                      {meta(m)}
                    </span>
                  </span>
                </a>
              );
            })}
            {data.lives.map((l) => (
              <div key={l.id} className="flex items-start gap-3 px-3 py-2.5">
                <Clock aria-hidden className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                <Video aria-hidden className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col leading-[1.35]">
                  <span className="text-foreground text-[13px]">{l.title}</span>
                  <span className="text-muted-foreground truncate text-[11px] tracking-[0.01em]">
                    {l.startsAt ? clean(liveFmt.format(new Date(l.startsAt))) : "Sin fecha"}
                    {l.provider ? ` · ${l.provider}` : ""}
                  </span>
                </span>
              </div>
            ))}
            {data.tasks.map((t) => (
              <Link
                key={t.id}
                href={`/aula/cursos/${data.slug}/evaluaciones#${t.id}`}
                className="hover:bg-muted/60 flex items-start gap-3 px-3 py-2.5"
              >
                <span className="border-input mt-0.5 size-4 shrink-0 rounded-full border-[1.5px]" />
                <Upload aria-hidden className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col leading-[1.35]">
                  <span className="text-foreground text-[13px]">{t.title}</span>
                  <span className="text-muted-foreground truncate text-[11px] tracking-[0.01em]">
                    {t.dueAt ? `Vence ${clean(dueFmt.format(new Date(t.dueAt)))}` : "Tarea"}
                    {t.required ? " · obligatoria" : ""}
                  </span>
                </span>
              </Link>
            ))}
            {data.quizzes.map((q) => (
              <div key={q.id} className="flex items-start gap-3 px-3 py-2.5">
                {unlocked ? (
                  <span className="border-input mt-0.5 size-4 shrink-0 rounded-full border-[1.5px]" />
                ) : (
                  <Lock aria-hidden className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                )}
                <CircleHelp aria-hidden className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col leading-[1.35]">
                  <span className="text-foreground text-[13px]">{q.title}</span>
                  <span className="text-muted-foreground truncate text-[11px] tracking-[0.01em]">
                    {unlocked
                      ? "Disponible"
                      : `Se abre al ver ${materials.length === 1 ? "el material" : `los ${materials.length} materiales`}`}
                  </span>
                </span>
              </div>
            ))}
            {materials.length + data.lives.length + data.tasks.length + data.quizzes.length ===
              0 && (
              <p className="text-muted-foreground px-3 py-3 text-[13px]">Nada por aquí todavía.</p>
            )}
          </>
        ) : (
          range(TYPICAL_MATERIALS + 2).map((i) => (
            <div key={i} className="flex items-start gap-3 px-3 py-2.5">
              <Bone className="mt-0.5 size-4 rounded-full" />
              <Bone className="mt-0.5 size-4 rounded-[4px]" />
              <span className="flex min-w-0 flex-1 flex-col leading-[1.35]">
                <TextBone className="text-[13px]" w={widthAt(i, 1)} />
                <TextBone className="text-[11px]" w="45%" />
              </span>
            </div>
          ))
        )}
      </ListCard>
    </PanelGroup>
  );
}

function MaterialCard({
  material: m,
  index,
  total,
  onToggle,
}: {
  material: AulaResource;
  index: number;
  total: number;
  onToggle: () => void;
}) {
  const Icon = KIND_ICON[m.kind];
  const answered = useReviewAnswered(
    m.id,
    m.questions.map((q) => q.id),
  );
  const [reviewOpen, setReviewOpen] = useState<boolean | null>(null);
  const n = m.questions.length;
  const allAnswered = n > 0 && answered === n;
  // Desmarcar no cierra un repaso ya respondido (decisión del plan 006).
  const reviewAvailable = m.reviewed || answered > 0;
  const showQuiz = reviewAvailable && (reviewOpen ?? !allAnswered);
  const isVideo = (m.kind === "VIDEO" || m.kind === "RECORDING") && m.embed;

  return (
    <PanelGroup
      title={`Material ${index + 1} de ${total} · ${RESOURCE_KIND_LABEL[m.kind]}`}
      aside={
        [m.provider, m.durationMin > 0 ? `${m.durationMin} min` : null]
          .filter(Boolean)
          .join(" · ") || undefined
      }
      className="scroll-mt-4"
    >
      <div
        id={`material-${m.id}`}
        className="bg-popover border-border divide-border flex flex-col divide-y overflow-hidden rounded-[var(--radius-md)] border"
      >
        {isVideo ? (
          <div className="p-2">
            <div className="border-border aspect-video overflow-hidden rounded-[var(--radius-sm)] border bg-black">
              <iframe
                src={m.embed!}
                title={m.title}
                loading="lazy"
                className="size-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        ) : (
          <a
            href={m.url ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:bg-muted/60 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)]">
              <Icon aria-hidden className="text-foreground size-[18px]" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
              <span className="text-foreground truncate text-[14px] font-medium">{m.title}</span>
              <span className="text-muted-foreground truncate text-[12px]">{meta(m)}</span>
            </span>
            <span className="text-muted-foreground hidden shrink-0 items-center gap-1 text-[12px] sm:flex">
              Abrir {m.provider ? `en ${m.provider}` : "enlace"}
            </span>
            <ArrowUpRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
          </a>
        )}

        {(m.body || m.attachments.length > 0) && (
          <div className="flex flex-col gap-3 px-4 py-3.5">
            {m.body && <RichView doc={m.body} className="max-w-[68ch]" />}
            {m.attachments.length > 0 && (
              <ul className="flex flex-col gap-1">
                {m.attachments.map((a) => (
                  <li key={a.id}>
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-foreground hover:bg-muted/60 flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-[14px]"
                    >
                      <Paperclip aria-hidden className="text-muted-foreground size-4 shrink-0" />
                      <span className="min-w-0 flex-1 truncate">{a.title}</span>
                      <ArrowUpRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Pie: marcar como visto (Figma «Pie de material»). */}
        {m.reviewed ? (
          <div className="flex min-h-14 flex-wrap items-center gap-3 px-4 py-2.5">
            <StatusBadge label="Visto" tone="success" />
            <span className="text-muted-foreground min-w-0 flex-1 text-[12px] tracking-[0.01em]">
              Lo marcaste como visto{n > 0 ? " · el repaso ya está abierto" : ""}
            </span>
            <Button variant="ghost" onClick={onToggle}>
              Desmarcar
            </Button>
          </div>
        ) : (
          <div className="flex min-h-14 flex-col gap-2.5 px-4 py-2.5 sm:flex-row sm:items-center">
            <span className="text-muted-foreground min-w-0 flex-1 text-[12px] tracking-[0.01em]">
              Cuando termines de verlo, márcalo{n > 0 ? ": se abre su repaso." : "."}
            </span>
            <Button variant="secondary" onClick={onToggle} className="w-full sm:w-auto">
              <Check aria-hidden className="size-4" />
              Marcar como visto
            </Button>
          </div>
        )}

        {n > 0 &&
          (!reviewAvailable ? (
            <div className="bg-muted/40 flex items-start gap-3 px-4 py-3">
              <Lock aria-hidden className="text-foreground mt-0.5 size-4 shrink-0" />
              <span className="flex min-w-0 flex-col leading-[1.4]">
                <span className="text-foreground text-[12px] font-medium">
                  Repaso · {n} {n === 1 ? "pregunta" : "preguntas"}
                </span>
                <span className="text-muted-foreground text-[12px]">
                  Se abre cuando marques este material como visto. No cuenta para tu nota.
                </span>
              </span>
            </div>
          ) : showQuiz ? (
            <div className="p-2">
              <ReviewQuiz
                lessonId={m.id}
                questions={m.questions}
                onCollapse={() => setReviewOpen(false)}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setReviewOpen(true)}
              className="hover:bg-muted/60 flex items-start gap-3 px-4 py-3 text-left transition-colors"
            >
              <CircleCheck aria-hidden className="text-foreground mt-0.5 size-4 shrink-0" />
              <span className="flex min-w-0 flex-col leading-[1.4]">
                <span className="text-foreground text-[12px] font-medium">
                  Repaso · {answered} de {n} {n === 1 ? "respondida" : "respondidas"}
                </span>
                <span className="text-muted-foreground text-[12px]">
                  Lo puedes volver a abrir cuando quieras. No cuenta para tu nota.
                </span>
              </span>
            </button>
          ))}
      </div>
    </PanelGroup>
  );
}

function MaterialBone({ i, total }: { i: number; total: number }) {
  return (
    <PanelGroup title={`Material ${i + 1} de ${total} · `} aside={<InlineBone w="5em" />}>
      <div className="bg-popover border-border divide-border flex flex-col divide-y overflow-hidden rounded-[var(--radius-md)] border">
        <div className="flex items-center gap-3 px-4 py-3.5">
          <Bone className="size-9 rounded-[var(--radius-sm)]" />
          <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
            <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
            <TextBone className="text-[12px]" w="35%" />
          </span>
        </div>
        <div className="flex min-h-14 flex-col gap-2.5 px-4 py-2.5 sm:flex-row sm:items-center">
          <span className="text-muted-foreground min-w-0 flex-1 text-[12px] tracking-[0.01em]">
            <TextBone w="60%" />
          </span>
          <Bone className="h-11 w-full rounded-[var(--radius-sm)] sm:w-[180px]" />
        </div>
        <div className="bg-muted/40 flex items-start gap-3 px-4 py-3">
          <Lock aria-hidden className="text-foreground mt-0.5 size-4 shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
            <TextBone className="text-[12px] font-medium" w="9em" />
            <TextBone className="text-[12px]" w="75%" />
          </span>
        </div>
      </div>
    </PanelGroup>
  );
}
