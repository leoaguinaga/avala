"use client";

import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  Circle,
  Info,
  LifeBuoy,
  MessageSquare,
  Play,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  BadgeBone,
  Bone,
  InlineBone,
  LoadingStatus,
  TextBone,
  widthAt,
} from "@/components/ui/skeleton";
import { BLOCK_NOUN } from "@/lib/block-schedule";
import { longDayTitle } from "@/lib/panel-format";
import { useKnownCourse } from "@/components/known-courses";
import { CourseTabs } from "./components/course-tabs";
import {
  Breadcrumb,
  Cell,
  chipClass,
  DataTable,
  Eyebrow,
  LinkTabs,
  ListCard,
  PageTitle,
  PanelGroup,
  Row,
} from "./components/panel-ui";

/**
 * Skeletons 1:1 del panel docente (norma de CLAUDE.md). Repiten el árbol de cada página con las
 * mismas piezas de panel-ui y ponen huesos solo donde van datos de la BD. Si cambias una página,
 * cambia aquí su skeleton en el mismo commit.
 */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * ¿La ficha sale con editor o en solo lectura? Al navegar lo sabe la barra lateral; en la carga
 * completa se asume editor (organización o docente dueño del curso).
 */
function useCanEdit(slug: string) {
  return useKnownCourse(slug)?.canEdit ?? true;
}
const COUNT = <InlineBone w="0.9em" />;

/** «Ver como alumno»: mismo botón, sin grupos todavía. */
function PreviewButtonBone({ label = "Ver como alumno" }: { label?: string }) {
  return (
    <Button variant="secondary" disabled>
      <Play aria-hidden className="size-4" />
      {label}
    </Button>
  );
}

/** PersonCell: nombre (Label/M) + documento (Mono/S). */
function PersonBone({ i, mono = true }: { i: number; mono?: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
      <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
      <TextBone
        className={mono ? "font-mono text-[12px]" : "text-[12px] tracking-[0.01em]"}
        w={mono ? "7em" : "45%"}
      />
    </div>
  );
}

function ProgressBone() {
  return (
    <div className="flex items-center gap-2">
      <TextBone className="w-9 text-[12px] tracking-[0.01em]" w="70%" />
      <Bone className="h-1 w-16 rounded-full" />
    </div>
  );
}

/* --------------------------------- páginas -------------------------------- */

/** /docente · Pendientes. */
export function PendientesSkeleton() {
  return (
    <>
      <LoadingStatus />
      <div className="flex flex-col gap-1">
        <Eyebrow>{longDayTitle(new Date())}</Eyebrow>
        <PageTitle actions={<PreviewButtonBone />}>Pendientes</PageTitle>
      </div>

      <div className="flex flex-col gap-3 md:flex-row">
        {["Tareas por calificar", "Sesiones en vivo esta semana", "Alumnos sin avance"].map((t) => (
          <PanelGroup key={t} title={t} className="min-w-0 flex-1">
            <div className="bg-popover border-border flex flex-col gap-1 rounded-[var(--radius-md)] border p-4">
              <TextBone
                className="text-[38px] font-light leading-[1.08] tracking-[-0.025em]"
                w="1.1em"
              />
              <TextBone className="text-[12px] tracking-[0.01em]" w="60%" />
            </div>
          </PanelGroup>
        ))}
      </div>

      <PanelGroup title="Tareas por calificar" aside={<InlineBone w="4.5em" />}>
        <DataTable
          minWidth="min-w-[640px]"
          head={
            <>
              <Cell head className="flex-1">
                Alumno
              </Cell>
              <Cell head className="w-[260px]">
                Tarea
              </Cell>
              <Cell head className="w-[170px]">
                Entregada
              </Cell>
              <Cell head className="w-[120px]" />
            </>
          }
        >
          {range(4).map((i) => (
            <Row key={i}>
              <Cell className="flex-1">
                <PersonBone i={i} />
              </Cell>
              <Cell className="w-[260px]">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                  <TextBone className="text-[14px]" w={widthAt(i, 2)} />
                  <TextBone className="text-[12px] tracking-[0.01em]" w="55%" />
                </div>
              </Cell>
              <Cell className="w-[170px] text-[14px]">
                <TextBone w="5.5em" />
              </Cell>
              <Cell className="w-[120px] justify-end">
                <Bone className="h-9 w-[84px] rounded-[var(--radius-sm)]" />
              </Cell>
            </Row>
          ))}
        </DataTable>
      </PanelGroup>
    </>
  );
}

const COURSE_TABS = [
  { param: "publicados", label: "Publicados" },
  { param: "borradores", label: "Borradores" },
  { param: "archivados", label: "Archivados" },
];

/** /docente/cursos. */
export function CursosSkeleton({ estado }: { estado: string | null }) {
  const tab = COURSE_TABS.find((t) => t.param === estado) ?? COURSE_TABS[0]!;
  return (
    <>
      <LoadingStatus />
      <PageTitle>Cursos</PageTitle>
      <LinkTabs
        label="Estado del curso"
        items={COURSE_TABS.map((t, i) => ({
          href: i === 0 ? "/docente/cursos" : `/docente/cursos?estado=${t.param}`,
          label: t.label,
          count: COUNT,
          active: t === tab,
        }))}
      />
      <PanelGroup title={tab.label} aside={<InlineBone w="3.5em" />}>
        <DataTable
          minWidth="min-w-[820px]"
          head={
            <>
              <Cell head className="flex-1">
                Curso
              </Cell>
              <Cell head className="w-[110px]">
                Alumnos
              </Cell>
              <Cell head className="w-[190px]">
                Avance promedio
              </Cell>
              <Cell head className="w-[170px]">
                Certificados
              </Cell>
              <Cell head className="w-[140px]">
                Estado
              </Cell>
              <Cell head className="w-[40px]" />
            </>
          }
        >
          {range(4).map((i) => (
            <Row key={i}>
              <Cell className="flex-1">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                  <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
                  <TextBone className="text-[12px] tracking-[0.01em]" w="30%" />
                </div>
              </Cell>
              <Cell className="w-[110px] font-mono text-[13px]">
                <TextBone w="1.6em" />
              </Cell>
              <Cell className="w-[190px]">
                <ProgressBone />
              </Cell>
              <Cell className="w-[170px] text-[14px]">
                <TextBone w="6em" />
              </Cell>
              <Cell className="w-[140px]">
                <BadgeBone />
              </Cell>
              <Cell className="w-[40px] justify-end">
                <Bone className="size-10 rounded-[var(--radius-sm)]" />
              </Cell>
            </Row>
          ))}
        </DataTable>
      </PanelGroup>
    </>
  );
}

/** /docente/alumnos. */
export function AlumnosSkeleton({ vista, q }: { vista: string | null; q: string | null }) {
  const onlyStale = vista === "sin-avance";
  const query = (q ?? "").trim();
  const qs = query ? `&q=${encodeURIComponent(q ?? "")}` : "";
  return (
    <>
      <LoadingStatus />
      <div className="flex flex-col gap-1">
        <TextBone as="p" className="text-[14px] leading-[1.45]" w="16em" />
        <PageTitle>Alumnos</PageTitle>
      </div>
      <LinkTabs
        label="Vista"
        items={[
          {
            href: `/docente/alumnos${qs ? `?${qs.slice(1)}` : ""}`,
            label: "Todos",
            count: COUNT,
            active: !onlyStale,
          },
          {
            href: `/docente/alumnos?vista=sin-avance${qs}`,
            label: "Sin avance",
            count: COUNT,
            active: onlyStale,
          },
        ]}
      />
      <PanelGroup
        title={query ? `Resultados para «${q}»` : onlyStale ? "Más de 7 días sin entrar" : "Todos"}
        aside={COUNT}
      >
        <DataTable
          minWidth="min-w-[780px]"
          head={
            <>
              <Cell head className="flex-1">
                Alumno
              </Cell>
              <Cell head className="w-[240px]">
                Curso y grupo
              </Cell>
              <Cell head className="w-[80px]">
                Nota
              </Cell>
              <Cell head className="w-[120px]">
                Último acceso
              </Cell>
              <Cell head className="w-[120px]">
                Estado
              </Cell>
            </>
          }
        >
          {range(6).map((i) => (
            <Row key={i}>
              <Cell className="flex-1">
                <PersonBone i={i} />
              </Cell>
              <Cell className="w-[240px]">
                <PersonBone i={i + 3} mono={false} />
              </Cell>
              <Cell className="w-[80px] font-mono text-[13px]">
                <TextBone w="1.4em" />
              </Cell>
              <Cell className="w-[120px] text-[14px]">
                <TextBone w="4em" />
              </Cell>
              <Cell className="w-[120px]">
                <BadgeBone w="w-[76px]" />
              </Cell>
            </Row>
          ))}
        </DataTable>
      </PanelGroup>
    </>
  );
}

/** /docente/calificar: cola a la izquierda, la entrega abierta y el formulario a la derecha. */
export function CalificarSkeleton() {
  return (
    <>
      <LoadingStatus />
      <div className="flex flex-col gap-3">
        <Breadcrumb items={[{ label: "Pendientes", href: "/docente" }, { label: "Calificar" }]} />
        <PageTitle size="l">Calificar</PageTitle>
      </div>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <PanelGroup
          title="Por calificar"
          aside={COUNT}
          className="lg:sticky lg:top-4 lg:w-[300px] lg:shrink-0"
        >
          <ListCard className="divide-border divide-y">
            {range(4).map((i) => (
              <div
                key={i}
                className={cn(
                  "flex flex-col gap-0.5 px-4 py-3 leading-[1.3]",
                  i === 0 && "bg-muted",
                )}
              >
                <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
                <TextBone className="text-[12px] tracking-[0.01em]" w={widthAt(i, 4)} />
              </div>
            ))}
          </ListCard>
        </PanelGroup>

        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <PanelGroup title={<InlineBone w="10em" />} aside={<InlineBone w="14em" />}>
            <ListCard className="flex flex-col gap-4 p-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground text-[12px] tracking-[0.01em]">Alumno</span>
                <TextBone className="text-[15px] font-medium" w="40%" />
              </div>
              <div className="flex flex-col gap-2">
                <div className="bg-muted flex items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2.5">
                  <Bone className="size-4" />
                  <span className="flex min-w-0 flex-1 flex-col leading-[1.3]">
                    <TextBone className="text-[14px] font-medium" w="25%" />
                    <TextBone className="font-mono text-[12px]" w="35%" />
                  </span>
                  <span className="text-muted-foreground shrink-0 text-[12px]">
                    Abre en pestaña nueva
                  </span>
                </div>
              </div>
            </ListCard>
          </PanelGroup>

          <PanelGroup title="Tu calificación" aside={<InlineBone w="6.5em" />}>
            <ListCard className="flex flex-col gap-4 p-4">
              <div className="flex flex-col gap-2">
                <span className="text-foreground text-[14px] font-medium">Nota</span>
                <div className="bg-popover border-input flex h-11 w-[140px] items-center gap-2 rounded-[var(--radius-sm)] border px-3">
                  <span className="min-w-0 flex-1" />
                  <span className="text-muted-foreground text-[12px]">/ 20</span>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-foreground text-[14px] font-medium">
                  Comentario para <InlineBone w="4em" />
                </span>
                <textarea
                  rows={4}
                  disabled
                  aria-hidden
                  tabIndex={-1}
                  placeholder="Qué hizo bien y qué puede mejorar."
                  className="bg-popover border-input text-foreground placeholder:text-muted-foreground w-full resize-y rounded-[var(--radius-sm)] border px-3 py-2.5 text-[15px] leading-[1.55] outline-none"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" disabled>
                  Observar con comentario
                </Button>
                <Button disabled>Guardar nota y seguir</Button>
              </div>
            </ListCard>
          </PanelGroup>
        </div>
      </div>
    </>
  );
}

/** /docente/ayuda (consultas) o ?vista=soporte (sin datos: es la página real). */
export function PanelHelpSkeleton({ vista }: { vista: string | null }) {
  const support = vista === "soporte";
  return (
    <>
      <LoadingStatus />
      <PageTitle>Ayuda</PageTitle>
      <LinkTabs
        label="Ayuda"
        items={[
          {
            href: "/docente/ayuda",
            label: "Consultas de alumnos",
            icon: MessageSquare,
            count: support ? undefined : COUNT,
            active: !support,
          },
          {
            href: "/docente/ayuda?vista=soporte",
            label: "Soporte de Avala",
            icon: LifeBuoy,
            active: support,
          },
        ]}
      />
      {support ? (
        <PanelGroup title="Soporte de Avala">
          <ListCard className="flex flex-col gap-2 p-4 text-[14px] leading-[1.55]">
            <p className="text-foreground">
              ¿Algo no funciona en la plataforma? Escríbenos y te respondemos en horario laboral.
            </p>
            <p className="text-muted-foreground">
              Los pagos, matrículas y certificados los gestiona tu organización: consúltalos con
              ella.
            </p>
            <a href="mailto:soporte@avala.pe" className="text-foreground font-medium underline">
              soporte@avala.pe
            </a>
          </ListCard>
        </PanelGroup>
      ) : (
        <PanelGroup title="Consultas sobre el contenido" aside={COUNT}>
          <DataTable
            minWidth="min-w-[760px]"
            head={
              <>
                <Cell head className="w-[220px]">
                  Alumno
                </Cell>
                <Cell head className="flex-1">
                  Consulta
                </Cell>
                <Cell head className="w-[130px]">
                  Grupo
                </Cell>
                <Cell head className="w-[110px]">
                  Recibida
                </Cell>
                <Cell head className="w-[110px]">
                  Estado
                </Cell>
              </>
            }
          >
            {range(4).map((i) => (
              <div key={i} className="flex min-h-[58px] w-full items-center gap-3 px-4 py-2">
                <span className="flex w-[220px] min-w-0 flex-col gap-0.5 leading-[1.3]">
                  <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
                  <TextBone className="font-mono text-[12px]" w="70%" />
                </span>
                <TextBone className="min-w-0 flex-1 text-[14px]" w={widthAt(i, 3)} />
                <TextBone className="w-[130px] text-[14px]" w="70%" />
                <TextBone className="w-[110px] text-[14px]" w="65%" />
                <span className="w-[110px]">
                  <BadgeBone w="w-[78px]" />
                </span>
              </div>
            ))}
          </DataTable>
        </PanelGroup>
      )}
    </>
  );
}

/* ------------------------------ ficha de curso ----------------------------- */

/** Cabecera del layout de /docente/cursos/[slug]: ruta, título, acciones y pestañas. */
export function PanelCourseHeaderSkeleton({
  slug,
  children,
}: {
  slug: string;
  children: React.ReactNode;
}) {
  // Al navegar, la barra lateral ya trae el título: va real (mismo envuelto de línea).
  const known = useKnownCourse(slug);
  return (
    <>
      <div className="flex flex-col gap-3">
        <Breadcrumb
          items={[
            { label: "Cursos", href: "/docente/cursos" },
            { label: known?.title ?? <InlineBone w="8em" /> },
          ]}
          badge={<BadgeBone w="w-[84px]" />}
        />
        <PageTitle
          size="l"
          actions={
            <>
              <PreviewButtonBone label="Vista previa" />
              <Bone className="h-[44px] w-[104px] rounded-[var(--radius-sm)]" />
            </>
          }
        >
          {known ? known.title : <InlineBone w="9em" />}
        </PageTitle>
      </div>
      <CourseTabs slug={slug} />
      {children}
    </>
  );
}

const FACTS = [
  "Categoría",
  "Nivel",
  "Horas certificables",
  "Modalidad",
  "Precio",
  "Docente del contenido",
];

/** /docente/cursos/[slug]/informacion. */
export function InformacionSkeleton({ slug }: { slug: string }) {
  const canEdit = useCanEdit(slug);
  return (
    <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
      <LoadingStatus />
      <PanelGroup title="Descripción" className="xl:flex-1">
        <ListCard className="p-4">
          {canEdit ? (
            <div className="flex flex-col gap-3">
              <textarea
                rows={7}
                disabled
                aria-hidden
                tabIndex={-1}
                className="bg-popover border-input w-full resize-y rounded-[var(--radius-sm)] border px-3 py-2.5 text-[15px] leading-[1.55] outline-none"
              />
              <div className="flex items-center justify-between gap-3">
                <TextBone className="text-[12px] tracking-[0.01em]" w="5em" />
                <Button disabled>Guardar descripción</Button>
              </div>
            </div>
          ) : (
            <div className="text-[15px] leading-[1.55]">
              <TextBone w="96%" />
              <TextBone w="58%" />
            </div>
          )}
        </ListCard>
      </PanelGroup>
      <PanelGroup
        title="Datos del curso"
        aside="Los define la organización"
        className="xl:w-[340px]"
      >
        <ListCard>
          <dl className="divide-border divide-y">
            {FACTS.map((k, i) => (
              <div key={k} className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-muted-foreground text-[14px]">{k}</dt>
                <dd className="flex flex-1 justify-end text-[14px] font-medium">
                  <TextBone w={["5em", "4em", "2.5em", "4.5em", "4em", "7em"][i]} />
                </dd>
              </div>
            ))}
          </dl>
        </ListCard>
      </PanelGroup>
    </div>
  );
}

/** /docente/cursos/[slug]/contenido (ContentBuilder). */
export function ContenidoSkeleton({ slug }: { slug: string }) {
  const canEdit = useCanEdit(slug);
  return (
    <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
      <LoadingStatus />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-[14px]">Organizar por</span>
          {(["WEEK", "UNIT", "MODULE"] as const).map((l) => (
            <span key={l} className={chipClass(false)}>
              {BLOCK_NOUN[l].many}
            </span>
          ))}
          <span className="flex-1" />
          <TextBone className="text-[12px] tracking-[0.01em]" w="16em" />
        </div>

        {range(3).map((b) => {
          const open = b < 2;
          return (
            <section
              key={b}
              className={cn(
                "bg-muted border-border flex w-full flex-col rounded-[var(--radius-lg)] border px-[5px]",
                open && "pb-[5px]",
              )}
            >
              <header className="flex min-h-[44px] items-center gap-2.5 py-1 pl-2.5 pr-1">
                <span className="flex min-w-0 flex-1 items-center gap-2.5">
                  {open ? (
                    <ChevronDown aria-hidden className="text-foreground size-4 shrink-0" />
                  ) : (
                    <ChevronRight aria-hidden className="text-foreground size-4 shrink-0" />
                  )}
                  <TextBone className="text-[14px] font-medium leading-[1.3]" w="9em" />
                  <TextBone className="hidden text-[12px] tracking-[0.01em] sm:block" w="7em" />
                </span>
                {canEdit && <Bone className="h-[44px] w-[104px] rounded-[var(--radius-sm)]" />}
                {canEdit && <Bone className="size-7 rounded-[8px]" />}
              </header>
              {open && (
                <div className="bg-popover border-border divide-border flex w-full flex-col divide-y overflow-hidden rounded-[var(--radius-md)] border">
                  {range(2).map((i) => (
                    <div key={i} className="flex items-center gap-3 py-2.5 pl-3 pr-2">
                      <Bone className="size-4" />
                      <Bone className="size-8 rounded-[8px]" />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                        <TextBone className="text-[14px]" w={widthAt(i + b)} />
                        <TextBone className="text-[12px] tracking-[0.01em]" w="35%" />
                      </div>
                      <Bone className="size-7 rounded-[8px]" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}

        <div className="bg-info-subtle text-info-foreground flex items-start gap-3 rounded-[var(--radius-md)] px-4 py-3 text-[14px] leading-[1.45]">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p className="min-w-0 flex-1">
            Las clases en vivo no van en la plantilla: cada grupo tiene su horario y su enlace de
            Zoom o Meet.{" "}
            <Link href={`/docente/cursos/${slug}/grupos`} className="font-medium underline">
              Ir a Grupos
            </Link>
          </p>
        </div>
        {canEdit && <Bone className="h-14 w-full rounded-[var(--radius-lg)]" />}
      </div>

      <PanelGroup
        title="Para publicar"
        aside={<InlineBone w="3.5em" />}
        className="xl:sticky xl:top-4 xl:w-[296px] xl:shrink-0"
      >
        <div className="bg-popover border-border divide-border flex flex-col divide-y rounded-[var(--radius-md)] border">
          {range(6).map((i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2.5">
              <Circle aria-hidden className="text-muted-foreground size-4 shrink-0" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                <TextBone className="text-[14px]" w={widthAt(i, 1)} />
              </span>
            </div>
          ))}
        </div>
        <p className="text-muted-foreground px-2.5 pb-1.5 pt-2.5 text-[12px] leading-[1.4] tracking-[0.01em]">
          La organización publica el curso cuando todo esté listo.
        </p>
      </PanelGroup>
    </div>
  );
}

const EXAM_ROWS: { label: string; hint?: string; suffix?: string }[] = [
  {
    label: "Nota mínima",
    hint: "Escala vigesimal; se muestra al alumno antes de empezar.",
    suffix: "/ 20",
  },
  { label: "Intentos", hint: "El docente puede habilitar uno más, con motivo." },
  { label: "Tiempo", suffix: "min" },
  {
    label: "Espera entre intentos",
    hint: "Para que el alumno repase antes de volver a intentar.",
    suffix: "h",
  },
  { label: "Preguntas por intento", hint: "Se eligen al azar del banco del curso." },
];

/** /docente/cursos/[slug]/evaluaciones (EvaluationsEditor). */
export function PanelEvaluationsSkeleton({ slug }: { slug: string }) {
  const canEdit = useCanEdit(slug);
  return (
    <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
      <LoadingStatus />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <PanelGroup
          title="Examen final"
          action={
            <>
              <BadgeBone w="w-[150px]" />
              {canEdit && <Bone className="h-[44px] w-[148px] rounded-[var(--radius-sm)]" />}
            </>
          }
        >
          <ListCard>
            {EXAM_ROWS.map((r, i) => (
              <div
                key={r.label}
                className={cn(
                  "flex items-center gap-4 px-4 py-3",
                  i < EXAM_ROWS.length - 1 && "border-border border-b",
                )}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-foreground text-[14px] font-medium leading-[1.3]">
                    {r.label}
                  </span>
                  {r.hint && (
                    <span className="text-muted-foreground text-[12px] leading-[1.4] tracking-[0.01em]">
                      {r.hint}
                    </span>
                  )}
                </div>
                <div className="bg-popover border-input flex h-9 w-[120px] shrink-0 items-center gap-2 rounded-[var(--radius-sm)] border px-3">
                  <TextBone
                    className="min-w-0 flex-1 font-mono text-[14px] font-medium"
                    w="1.4em"
                  />
                  {r.suffix && (
                    <span className="text-muted-foreground shrink-0 text-[12px] tracking-[0.01em]">
                      {r.suffix}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </ListCard>
        </PanelGroup>

        {(["Quizzes por módulo", "Tareas"] as const).map((title, g) => (
          <PanelGroup
            key={title}
            title={title}
            action={
              canEdit ? <Bone className="h-[44px] w-[84px] rounded-[var(--radius-sm)]" /> : null
            }
          >
            <ListCard className="divide-border divide-y">
              {range(2).map((i) => (
                <div
                  key={i}
                  className={cn(
                    "flex items-center gap-3 px-4",
                    g === 0 ? "h-14" : "min-h-[60px] py-2",
                  )}
                >
                  <BadgeBone w="w-[64px]" />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                    <TextBone className="text-[14px] font-medium" w={widthAt(i + g)} />
                    <TextBone className="text-[12px] tracking-[0.01em]" w="45%" />
                  </div>
                  <BadgeBone w={g === 0 ? "w-[100px]" : "w-[140px]"} />
                  {canEdit && <Bone className="size-10 rounded-[var(--radius-sm)]" />}
                </div>
              ))}
            </ListCard>
          </PanelGroup>
        ))}
      </div>

      <div className="flex flex-col gap-4 xl:w-[320px] xl:shrink-0">
        <PanelGroup title="Regla del certificado">
          <ListCard className="divide-border divide-y">
            {[
              "100 % de lecciones vistas",
              "Quizzes de módulo aprobados",
              "Tareas obligatorias aprobadas",
              null,
            ].map((label, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Bone className="size-5 rounded-[var(--radius-xs)]" />
                <span className="text-foreground min-w-0 flex-1 text-[14px] leading-[1.45]">
                  {label ?? (
                    <>
                      Examen final con <InlineBone w="1.2em" /> o más
                    </>
                  )}
                </span>
              </div>
            ))}
          </ListCard>
        </PanelGroup>
        <p className="text-muted-foreground px-2 text-[12px] leading-[1.4] tracking-[0.01em]">
          Cuando se cumplen todas, el certificado se emite solo y el alumno recibe un correo. Si
          desmarcas una, deja de exigirse para este curso.
        </p>
      </div>
    </div>
  );
}

const GROUP_FILTERS = [
  { key: "todos", label: "Todos" },
  { key: "en-curso", label: "En curso" },
  { key: "finalizados", label: "Finalizados" },
  { key: "desaprobados", label: "Desaprobados" },
];

/** /docente/cursos/[slug]/grupos. */
export function GruposSkeleton({ estado, q }: { estado: string | null; q: string | null }) {
  const active = GROUP_FILTERS.find((f) => f.key === estado) ?? GROUP_FILTERS[0]!;
  return (
    <div className="flex flex-col gap-4">
      <LoadingStatus />
      <div className="flex flex-wrap items-center gap-2">
        <div className="bg-popover border-input relative flex h-11 min-w-0 items-center rounded-[var(--radius-sm)] border pl-3 pr-9 sm:w-[340px]">
          <TextBone className="flex-1 text-[14px] font-medium" w="70%" />
          <ChevronDown
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute right-3 size-4"
          />
        </div>
        <span className="flex-1" />
        <div className="bg-muted flex h-9 w-full items-center gap-2 rounded-[var(--radius-sm)] px-3 sm:w-[240px]">
          <Search aria-hidden className="text-muted-foreground size-[15px] shrink-0" />
          <input
            type="search"
            disabled
            aria-hidden
            tabIndex={-1}
            defaultValue={q ?? undefined}
            placeholder="Buscar alumno o DNI"
            className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[14px] outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {GROUP_FILTERS.map((f) => (
          <span key={f.key} className={chipClass(f === active)}>
            {f.label}
            <InlineBone w="0.8em" />
          </span>
        ))}
      </div>

      <PanelGroup title={<InlineBone w="11em" />} aside={<InlineBone w="4.5em" />}>
        <DataTable
          minWidth="min-w-[780px]"
          head={
            <>
              <Cell head className="flex-1">
                Alumno
              </Cell>
              <Cell head className="w-[130px]">
                Estado
              </Cell>
              <Cell head className="w-[130px]">
                Avance
              </Cell>
              <Cell head className="w-[90px]">
                Nota
              </Cell>
              <Cell head className="w-[150px]">
                Último acceso
              </Cell>
            </>
          }
        >
          {range(6).map((i) => (
            <Row key={i}>
              <Cell className="flex-1">
                <PersonBone i={i} />
              </Cell>
              <Cell className="w-[130px]">
                <BadgeBone w="w-[80px]" />
              </Cell>
              <Cell className="w-[130px]">
                <ProgressBone />
              </Cell>
              <Cell className="w-[90px] font-mono text-[13px]">
                <TextBone w="2.8em" />
              </Cell>
              <Cell className="w-[150px] text-[14px]">
                <TextBone w="6em" />
              </Cell>
            </Row>
          ))}
        </DataTable>
      </PanelGroup>
      <p className="text-muted-foreground px-2 text-[12px] leading-[1.4] tracking-[0.01em]">
        Ves a un alumno cuando la organización confirma su pago.
      </p>
    </div>
  );
}
