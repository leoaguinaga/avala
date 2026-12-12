"use client";

import Link from "next/link";
import { SessionView } from "./components/session-view";
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Circle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  BadgeBone,
  Bone,
  InlineBone,
  LoadingStatus,
  TextBone,
  widthAt,
} from "@/components/ui/skeleton";
import {
  Cell,
  DataTable,
  Eyebrow,
  ListCard,
  PageTitle,
  PanelGroup,
  Row,
} from "@/features/teacher-panel/components/panel-ui";
import { longDayTitle } from "@/lib/panel-format";
import { siteHref } from "@/lib/site-url";
import { useKnownCourse } from "@/components/known-courses";
import { AskForm } from "./components/ask-form";
import { OrgLine } from "./components/aula-ui";
import { CourseTabs } from "./components/course-tabs";

/**
 * Skeletons 1:1 del aula del alumno (norma de CLAUDE.md). Cada uno repite el árbol de su página con
 * las mismas piezas (PanelGroup, ListCard, DataTable…) y pone huesos solo donde van datos de la BD.
 * Si cambias una página, cambia aquí su skeleton en el mismo commit.
 */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Franja de acento de las tarjetas (en la real es el color de la organización). */
const NEUTRAL_ACCENT = {
  boxShadow: "inset 3px 0 0 color-mix(in oklab, currentColor 12%, transparent)",
};

/* -------------------------------- piezas --------------------------------- */

/** OrgLine: marca de 16 px + «Organización · grupo» en 12 px. */
function OrgLineBone({ w = "45%" }: { w?: string }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2 text-[12px] tracking-[0.01em]">
      <Bone className="size-4 rounded-[6px]" />
      <TextBone w={w} className="flex-1" />
    </span>
  );
}

/** ProgressMini: «62 %» + pista de 64 px. */
function ProgressBone() {
  return (
    <div className="flex items-center gap-2">
      <TextBone className="w-9 text-[12px] tracking-[0.01em]" w="70%" />
      <Bone className="h-1 w-16 rounded-full" />
    </div>
  );
}

/** Fila de TaskRowView / AgendaRowView / LiveRow: ícono 36 px, dos líneas, dato y badge. */
function ListRowBone({ i, badge = true }: { i: number; badge?: boolean }) {
  return (
    <div className="flex min-h-[58px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
      <Bone className="size-9 rounded-[var(--radius-sm)]" />
      <span className="flex min-w-0 flex-1 basis-[200px] flex-col gap-0.5">
        <TextBone className="text-[14px] font-medium leading-[1.3]" w={widthAt(i)} />
        <TextBone className="text-[12px] tracking-[0.01em]" w={widthAt(i, 3)} />
      </span>
      <TextBone className="text-[12px] tracking-[0.01em]" w="72px" />
      {badge && <BadgeBone />}
    </div>
  );
}

function RowsCard({ rows, badge }: { rows: number; badge?: boolean }) {
  return (
    <ListCard className="divide-border divide-y">
      {range(rows).map((i) => (
        <ListRowBone key={i} i={i} badge={badge} />
      ))}
    </ListCard>
  );
}

/** CourseCardView en estado «en curso». */
function CourseCardBone({ i }: { i: number }) {
  return (
    <div
      className="bg-popover border-border flex min-w-0 flex-col gap-3 rounded-[var(--radius-md)] border p-4"
      style={NEUTRAL_ACCENT}
    >
      <div className="flex items-start gap-2">
        <OrgLineBone w={widthAt(i, 2)} />
        <span className="flex-1" />
        <BadgeBone w="w-[76px]" />
      </div>
      <TextBone as="h3" className="text-[17px] font-medium leading-[1.3]" w={widthAt(i)} />
      <TextBone className="text-[12px] tracking-[0.01em]" w="40%" />
      <ProgressBone />
      <TextBone as="p" className="text-[13px]" w={widthAt(i, 4)} />
      <span className="text-foreground mt-auto inline-flex items-center gap-1.5 text-[13px] font-medium">
        Entrar al aula
        <ArrowRight aria-hidden className="size-4" />
      </span>
    </div>
  );
}

/* -------------------------------- páginas -------------------------------- */

/** /aula · Inicio. */
export function AulaHomeSkeleton() {
  return (
    <>
      <LoadingStatus />
      <div className="flex flex-col gap-1">
        <Eyebrow>{longDayTitle(new Date())}</Eyebrow>
        <PageTitle>
          Hola, <InlineBone w="3.2em" />
        </PageTitle>
      </div>

      <PanelGroup title="Continúa donde te quedaste">
        <div
          className="bg-popover border-border flex flex-col gap-4 rounded-[var(--radius-md)] border p-5 sm:flex-row sm:items-end"
          style={NEUTRAL_ACCENT}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <OrgLineBone w="40%" />
            <TextBone
              as="h2"
              className="text-[26px] font-light leading-[1.15] tracking-[-0.02em]"
              w="55%"
            />
            <TextBone as="p" className="text-[13px]" w="50%" />
            <ProgressBone />
          </div>
          <span className={buttonVariants({ size: "sm" })}>
            Entrar al aula
            <ArrowRight aria-hidden className="size-4" />
          </span>
        </div>
      </PanelGroup>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <PanelGroup
          title="Por entregar"
          aside={<InlineBone w="0.8em" />}
          action={
            <Link
              href="/aula/tareas"
              className="text-foreground text-[12px] font-medium tracking-[0.01em] hover:underline"
            >
              Ver tareas
            </Link>
          }
        >
          <RowsCard rows={3} />
        </PanelGroup>
        <PanelGroup
          title="Próximas clases en vivo"
          action={
            <Link
              href="/aula/calendario"
              className="text-foreground text-[12px] font-medium tracking-[0.01em] hover:underline"
            >
              Ver calendario
            </Link>
          }
        >
          <RowsCard rows={3} badge={false} />
        </PanelGroup>
      </div>
    </>
  );
}

/** /aula/cursos · Mis cursos. */
export function AulaCoursesSkeleton() {
  return (
    <>
      <LoadingStatus />
      <PageTitle
        actions={
          <a
            href={siteHref("/cursos")}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Ver más cursos
          </a>
        }
      >
        Mis cursos
      </PageTitle>
      <PanelGroup title="En curso" aside={<InlineBone w="0.8em" />}>
        <div className="grid gap-[5px] md:grid-cols-2 2xl:grid-cols-3">
          {range(2).map((i) => (
            <CourseCardBone key={i} i={i} />
          ))}
        </div>
      </PanelGroup>
    </>
  );
}

/** /aula/calendario. */
export function CalendarSkeleton() {
  return (
    <>
      <LoadingStatus />
      <PageTitle>Calendario</PageTitle>
      <p className="text-muted-foreground -mt-2 text-[14px]">
        Clases en vivo, plazos de tareas y bloques que se abren en las próximas cuatro semanas.
      </p>
      {range(2).map((d) => (
        <PanelGroup
          key={d}
          title={<InlineBone w={d === 0 ? "14em" : "11em"} />}
          aside={<InlineBone w="0.8em" />}
        >
          <ListCard className="divide-border divide-y">
            {range(2).map((i) => (
              <ListRowBone key={i} i={i + d} badge={false} />
            ))}
          </ListCard>
        </PanelGroup>
      ))}
    </>
  );
}

/** /aula/tareas. */
export function TasksSkeleton() {
  return (
    <>
      <LoadingStatus />
      <PageTitle>Tareas</PageTitle>
      <PanelGroup title="Por entregar" aside={<InlineBone w="0.8em" />}>
        <RowsCard rows={3} />
      </PanelGroup>
      <PanelGroup title="En revisión" aside={<InlineBone w="0.8em" />}>
        <RowsCard rows={1} />
      </PanelGroup>
    </>
  );
}

/** /aula/certificados (StudentCertificates). */
export function CertificatesSkeleton() {
  return (
    <>
      <LoadingStatus />
      <PageTitle>Certificados</PageTitle>
      <PanelGroup title="Emitidos" aside={<InlineBone w="0.8em" />}>
        <div className="grid gap-[5px] md:grid-cols-2">
          {range(2).map((i) => (
            <div
              key={i}
              className="bg-popover border-border flex flex-col gap-3 rounded-[var(--radius-md)] border p-4"
              style={NEUTRAL_ACCENT}
            >
              <div className="flex items-start gap-2">
                <OrgLineBone w={widthAt(i, 2)} />
                <span className="flex-1" />
                <BadgeBone w="w-[64px]" />
              </div>
              <div className="flex items-start gap-3">
                <Bone className="mt-0.5 size-5 rounded-full" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <TextBone
                    as="h3"
                    className="text-[16px] font-medium leading-[1.3]"
                    w={widthAt(i)}
                  />
                  <TextBone as="p" className="text-[12px] tracking-[0.01em]" w="75%" />
                  <TextBone as="p" className="font-mono text-[13px]" w="9em" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Bone className="h-9 w-[132px] rounded-[var(--radius-sm)]" />
                <Bone className="h-9 w-[96px] rounded-[var(--radius-sm)]" />
                <Bone className="h-9 w-[124px] rounded-[var(--radius-sm)]" />
              </div>
            </div>
          ))}
        </div>
      </PanelGroup>
      <PanelGroup title="Para certificarte">
        <ListCard className="divide-border divide-y">
          {range(1).map((i) => (
            <div key={i} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="flex min-w-0 flex-1 basis-[240px] flex-col gap-1">
                <TextBone className="text-[14px] font-medium" w="45%" />
                <TextBone className="text-[13px]" w="60%" />
              </div>
              <span className="text-foreground text-[13px] font-medium">Ver notas</span>
            </div>
          ))}
        </ListCard>
      </PanelGroup>
    </>
  );
}

/** /aula/ayuda. */
export function AulaHelpSkeleton() {
  return (
    <>
      <LoadingStatus />
      <PageTitle>Ayuda</PageTitle>
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <PanelGroup title="Mis preguntas" aside={<InlineBone w="0.8em" />}>
            <ListCard className="divide-border divide-y">
              {range(2).map((i) => (
                <div key={i} className="flex flex-col gap-2 px-4 py-4">
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="flex min-w-0 flex-1 basis-[220px] flex-col gap-0.5">
                      <TextBone
                        as="h3"
                        className="text-[14px] font-medium leading-[1.35]"
                        w={widthAt(i)}
                      />
                      <TextBone as="p" className="text-[12px] tracking-[0.01em]" w="50%" />
                    </div>
                    <BadgeBone w="w-[92px]" />
                  </div>
                  <TextBone as="p" className="text-[13px] leading-[1.5]" w="92%" />
                  <TextBone as="p" className="text-[13px] leading-[1.5]" w="64%" />
                </div>
              ))}
            </ListCard>
          </PanelGroup>
        </div>
        <div className="flex flex-col gap-3 xl:w-[400px] xl:shrink-0">
          <PanelGroup title="Hacer una pregunta">
            <ListCard>
              <AskForm courses={null} />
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

/* ------------------------------ aula de curso ----------------------------- */

/** Cabecera del layout de /aula/cursos/[slug]: volver, marca, título, avance, metadatos y pestañas. */
export function CourseHeaderSkeleton({
  slug,
  children,
}: {
  slug: string;
  children: React.ReactNode;
}) {
  // Al navegar, la barra lateral ya trae el título y la marca: van reales (mismo envuelto de línea).
  const known = useKnownCourse(slug);
  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/aula/cursos"
        className="text-muted-foreground hover:text-foreground -ml-1 inline-flex items-center gap-1 self-start text-[13px]"
      >
        <ChevronLeft aria-hidden className="size-4" /> Mis cursos
      </Link>
      <div className="flex flex-col gap-3">
        {known?.org ? <OrgLine org={known.org} /> : <OrgLineBone w="30%" />}
        <PageTitle
          size="l"
          actions={
            <div className="flex flex-col items-start gap-1 sm:items-end">
              <TextBone className="text-[12px] tracking-[0.01em]" w="96px" />
              <ProgressBone />
            </div>
          }
        >
          {known ? known.title : <InlineBone w="9em" />}
        </PageTitle>
        <TextBone as="p" className="text-[13px] leading-[1.45]" w="55%" />
      </div>
      <CourseTabs slug={slug} liveCount={0} dueCount={0} />
      {children}
    </div>
  );
}

/** Contenido por bloques: el bloque actual abierto con sus recursos y los siguientes cerrados. */
export function CourseContentSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <LoadingStatus />
      {/* «Para tu certificado te falta: …» (casi siempre presente mientras se cursa). */}
      <div className="bg-muted rounded-[var(--radius-md)] px-4 py-2.5 text-[13px] leading-[1.45]">
        <TextBone w="55%" />
      </div>
      {/* Bloque anterior, cerrado. */}
      <div className="bg-popover border-border overflow-hidden rounded-[var(--radius-md)] border">
        <BlockHeadBone />
      </div>
      {/* Bloque actual, abierto. */}
      <div className="bg-popover border-foreground/40 overflow-hidden rounded-[var(--radius-md)] border">
        <BlockHeadBone open current />
        <ul className="divide-border border-border divide-y border-t">
          {/* Plan 006: enlace a la página de la sesión. */}
          <li>
            <div className="bg-muted/40 flex items-center gap-3 py-2.5 pl-4 pr-4 sm:pl-5">
              <span className="text-muted-foreground w-[78px] shrink-0 font-mono text-[12px]">
                Sesión
              </span>
              <TextBone className="min-w-0 flex-1 text-[14px] font-medium" w="45%" />
              <TextBone className="shrink-0 text-[12px]" w="5.5em" />
              <ChevronRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
            </div>
          </li>
          {range(3).map((i) => (
            <li key={i}>
              <div className="flex items-center gap-2 py-2.5 pl-4 pr-3 sm:pl-5">
                <span className="-my-1 flex min-w-0 flex-1 items-center gap-3 py-1">
                  <Bone className="size-9 rounded-[var(--radius-sm)]" />
                  <span className="min-w-0 flex-1">
                    <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
                    <TextBone className="mt-0.5 text-[12px]" w="35%" />
                  </span>
                </span>
                <span className="flex size-9 shrink-0 items-center justify-center">
                  <Bone className="size-[22px] rounded-full" />
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
      {range(2).map((i) => (
        <div
          key={i}
          className="bg-muted/60 border-border flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[var(--radius-md)] border px-4 py-3.5 sm:px-5"
        >
          <TextBone className="w-[78px] font-mono text-[12px]" w="80%" />
          <TextBone className="min-w-0 flex-1 text-[15px] font-medium" w={widthAt(i, 2)} />
          <TextBone className="text-[12px]" w="150px" />
        </div>
      ))}
      <p className="text-muted-foreground px-1 pt-1 text-[12px] leading-[1.5] tracking-[0.01em]">
        Los videos y materiales se abren desde donde el docente los publicó (YouTube, Drive, Zoom).
        Marca cada recurso cuando lo revises para llevar tu avance.
      </p>
    </div>
  );
}

function BlockHeadBone({ open, current }: { open?: boolean; current?: boolean }) {
  return (
    <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 sm:px-5">
      <TextBone className="w-[78px] font-mono text-[12px]" w="80%" />
      <TextBone className="min-w-0 flex-1 basis-[160px] text-[15px] font-medium" w="50%" />
      {current && <BadgeBone w="w-[96px]" />}
      <TextBone className="hidden text-[12px] sm:block" w="88px" />
      <TextBone className="text-[12px]" w="24px" />
      <ChevronDown
        aria-hidden
        className={cn("text-muted-foreground size-[18px] shrink-0", open && "rotate-180")}
      />
    </div>
  );
}

/** /aula/cursos/[slug]/en-vivo. */
export function LiveSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <LoadingStatus />
      <PanelGroup title="Próximas" aside={<InlineBone w="0.8em" />}>
        <ListCard className="divide-border divide-y">
          {range(2).map((i) => (
            <div
              key={i}
              className="flex min-h-[58px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3"
            >
              <Bone className="size-9 rounded-[var(--radius-sm)]" />
              <span className="flex min-w-0 flex-1 basis-[200px] flex-col gap-0.5">
                <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
                <TextBone className="text-[12px] tracking-[0.01em]" w="40%" />
              </span>
              <TextBone className="text-[12px] tracking-[0.01em]" w="150px" />
              <span
                className={cn(
                  buttonVariants({ variant: "secondary", size: "sm" }),
                  "pointer-events-none opacity-50",
                )}
                aria-hidden
              >
                Unirse
              </span>
            </div>
          ))}
        </ListCard>
      </PanelGroup>
    </div>
  );
}

/** /aula/cursos/[slug]/evaluaciones. */
export function EvaluationsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <LoadingStatus />
      <PanelGroup title="Tareas" aside={<InlineBone w="0.8em" />}>
        <div className="flex flex-col gap-[5px]">
          {range(2).map((i) => (
            <div
              key={i}
              className="bg-popover border-border flex flex-col gap-3 rounded-[var(--radius-md)] border p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                <div className="flex min-w-0 flex-1 basis-[240px] flex-col gap-1">
                  <TextBone
                    as="h3"
                    className="text-[16px] font-medium leading-[1.3]"
                    w={widthAt(i)}
                  />
                  <TextBone as="p" className="text-[12px] tracking-[0.01em]" w="60%" />
                </div>
                <BadgeBone />
              </div>
              <TextBone as="p" className="text-[14px] leading-[1.55]" w="90%" />
              <TextBone as="p" className="text-[13px]" w="40%" />
            </div>
          ))}
        </div>
      </PanelGroup>
    </div>
  );
}

/** /aula/cursos/[slug]/notas. */
export function GradesSkeleton() {
  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
      <LoadingStatus />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <PanelGroup title="Notas" aside={<InlineBone w="7em" />}>
          <DataTable
            minWidth="min-w-[560px]"
            head={
              <>
                <Cell head className="flex-1">
                  Evaluación
                </Cell>
                <Cell head className="w-[90px]">
                  Mínima
                </Cell>
                <Cell head className="w-[90px]">
                  Nota
                </Cell>
                <Cell head className="w-[140px]">
                  Estado
                </Cell>
              </>
            }
          >
            {range(4).map((i) => (
              <Row key={i}>
                <Cell className="flex-1">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
                    <TextBone className="text-[12px]" w="20%" />
                  </span>
                </Cell>
                <Cell className="w-[90px] font-mono text-[13px]">
                  <TextBone w="1.4em" />
                </Cell>
                <Cell className="w-[90px] font-mono text-[14px]">
                  <TextBone w="1.4em" />
                </Cell>
                <Cell className="w-[140px]">
                  <BadgeBone />
                </Cell>
              </Row>
            ))}
          </DataTable>
        </PanelGroup>
      </div>
      <div className="flex flex-col gap-3 xl:w-[340px] xl:shrink-0">
        <PanelGroup title="Tu certificado">
          <ListCard>
            <ul className="divide-border divide-y">
              {range(3).map((i) => (
                <li key={i} className="flex items-start gap-3 px-4 py-3">
                  <Circle aria-hidden className="text-muted-foreground mt-0.5 size-5 shrink-0" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <TextBone className="text-[14px] leading-[1.35]" w={widthAt(i, 1)} />
                    <TextBone className="text-[12px] tracking-[0.01em]" w="45%" />
                  </span>
                </li>
              ))}
            </ul>
            <div className="border-border border-t px-4 py-3 text-[13px] leading-[1.45]">
              <TextBone w="70%" />
            </div>
          </ListCard>
        </PanelGroup>
        <p className="text-muted-foreground px-2 text-[12px] leading-[1.4] tracking-[0.01em]">
          Las notas son sobre 20. Marcar un recurso como revisado solo cuenta si la organización lo
          pide para certificar.
        </p>
      </div>
    </div>
  );
}

/** /aula/cursos/[slug]/sesion/[n] (plan 006): la misma vista sin datos, con su propia cabecera. */
export function SessionSkeleton({ slug }: { slug: string }) {
  const known = useKnownCourse(slug);
  return <SessionView data={null} slug={slug} courseTitleHint={known?.title} />;
}
