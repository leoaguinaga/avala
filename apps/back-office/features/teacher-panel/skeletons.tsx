"use client";

import Link from "next/link";
import {
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  Info,
  LifeBuoy,
  MessageSquare,
  Play,
  Search,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { ResourceEditor } from "./components/resource-editor";
import {
  ACTION_HEADER,
  Checkbox,
  confirmLabel,
  PAYMENT_COLS,
  PAYMENTS_MIN_WIDTH,
  PaymentsHead,
} from "./components/payments-to-confirm";
import {
  SeeAllLink,
  TO_GRADE_HEADER,
  TO_GRADE_MIN_WIDTH,
  ToGradeHead,
} from "./components/to-grade-group";
import {
  CONFIRMED_COLS,
  CONFIRMED_MIN_WIDTH,
  ConfirmedHead,
  OBSERVED_COLS,
  OBSERVED_MIN_WIDTH,
  ObservedHead,
  RESERVATION_COLS,
  RESERVATIONS_MIN_WIDTH,
  ReservationsHead,
} from "./components/payment-lists";
import { paymentsTab, paymentsTabItems } from "./payments-tabs";
import {
  ISSUED_COLS,
  ISSUED_MIN_WIDTH,
  IssuedHead,
  issueLabel,
  READY_ASIDE,
  READY_COLS,
  READY_MIN_WIDTH,
  ReadyHead,
} from "./components/certificates-panel";
import { ExportButton } from "./components/export-button";
import { OrgSettingsView, type SettingsHints } from "./components/org-settings";
import { settingsTab } from "./settings-tabs";
import { TeamView, type TeamHints } from "./components/team-panel";
import { teamTab } from "./team-tabs";
import { certificatesTab, certificatesTabItems, issuedTitle } from "./certificates-tabs";
import {
  Breadcrumb,
  Cell,
  chipClass,
  DataTable,
  EmptyRow,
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

function StatBones({ titles }: { titles: string[] }) {
  return (
    <div className="flex flex-col gap-3 md:flex-row">
      {titles.map((t) => (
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
  );
}

function PendientesHeader() {
  return (
    <div className="flex flex-col gap-1">
      <Eyebrow>{longDayTitle(new Date())}</Eyebrow>
      <PageTitle actions={<PreviewButtonBone />}>Pendientes</PageTitle>
    </div>
  );
}

/** Filas que lista Pendientes (igual que TO_GRADE_TAKE / PAYMENTS_TAKE en los servicios). */
const PENDING_ROWS = 8;
/** Sin marco (carga completa) no se sabe cuántas hay: la cantidad típica. */
const TYPICAL_ROWS = 4;

/** ToGradeGroup con huesos; `count` lo sabe el marco al navegar. */
function ToGradeBones({ count }: { count?: number }) {
  const rows = count === undefined ? TYPICAL_ROWS : Math.min(count, PENDING_ROWS);
  return (
    <PanelGroup
      title="Tareas por calificar"
      headerClassName={TO_GRADE_HEADER}
      aside={count === 0 ? undefined : <InlineBone w="1em" />}
      action={
        count === undefined ? (
          <Bone className="h-11 w-[104px] rounded-[var(--radius-sm)]" />
        ) : count > 0 ? (
          <SeeAllLink href="/panel/calificar" />
        ) : null
      }
    >
      <DataTable minWidth={TO_GRADE_MIN_WIDTH} head={<ToGradeHead />}>
        {rows === 0 && <EmptyRow>No tienes entregas por calificar. Buen trabajo.</EmptyRow>}
        {range(rows).map((i) => (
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
  );
}

/** /panel · Pendientes del docente (P1d). */
export function PendientesSkeleton({ toGrade }: { toGrade?: number }) {
  return (
    <>
      <LoadingStatus />
      <PendientesHeader />
      <StatBones
        titles={["Tareas por calificar", "Sesiones en vivo esta semana", "Alumnos sin avance"]}
      />
      <ToGradeBones count={toGrade} />
    </>
  );
}

/** «Pagos por confirmar» con huesos; `count` lo sabe el marco al navegar. */
function PaymentsBones({ count }: { count?: number }) {
  const rows = count === undefined ? TYPICAL_ROWS : Math.min(count, PENDING_ROWS);
  return (
    <PanelGroup
      title="Pagos por confirmar"
      headerClassName={ACTION_HEADER}
      aside={count !== undefined && count > PENDING_ROWS ? <InlineBone w="4em" /> : undefined}
      action={
        <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
          <Button variant="secondary" disabled>
            Observar
          </Button>
          <Button disabled>
            <Check aria-hidden className="size-4" />
            {confirmLabel(0)}
          </Button>
        </div>
      }
    >
      <DataTable
        minWidth={PAYMENTS_MIN_WIDTH}
        head={
          <PaymentsHead
            checkbox={<Checkbox label="Seleccionar todos" checked={false} disabled />}
          />
        }
      >
        {rows === 0 && <EmptyRow>No hay pagos por confirmar.</EmptyRow>}
        {range(rows).map((i) => (
          <Row key={i}>
            <Cell className={PAYMENT_COLS.check}>
              <Checkbox label="Seleccionar" checked={false} disabled />
            </Cell>
            <Cell className={PAYMENT_COLS.student}>
              <PersonBone i={i} />
            </Cell>
            <Cell className={cn(PAYMENT_COLS.course, "text-[14px]")}>
              <TextBone w={widthAt(i, 1)} />
            </Cell>
            <Cell className={cn(PAYMENT_COLS.amount, "font-mono text-[14px] font-medium")}>
              <TextBone w="6em" />
            </Cell>
            <Cell className={cn(PAYMENT_COLS.method, "text-[14px]")}>
              <TextBone w={widthAt(i, 3)} />
            </Cell>
            <Cell className={PAYMENT_COLS.state}>
              <BadgeBone w="w-[104px]" />
            </Cell>
            <Cell className={PAYMENT_COLS.menu}>
              <Bone className="size-10 rounded-[var(--radius-sm)]" />
            </Cell>
          </Row>
        ))}
      </DataTable>
    </PanelGroup>
  );
}

/** /panel · Pendientes de la organización (P1): pagos por confirmar arriba de las tareas. */
export function OrgPendientesSkeleton({
  payments,
  toGrade,
}: {
  payments: number;
  toGrade: number;
}) {
  return (
    <>
      <LoadingStatus />
      <PendientesHeader />
      <StatBones
        titles={["Pagos por confirmar", "Tareas por calificar", "Certificados por emitir"]}
      />

      <PaymentsBones count={payments} />

      <ToGradeBones count={toGrade} />
    </>
  );
}

const COURSE_TABS = [
  { param: "publicados", label: "Publicados" },
  { param: "borradores", label: "Borradores" },
  { param: "archivados", label: "Archivados" },
];

/** /panel/cursos. */
export function CursosSkeleton({ estado }: { estado: string | null }) {
  const tab = COURSE_TABS.find((t) => t.param === estado) ?? COURSE_TABS[0]!;
  return (
    <>
      <LoadingStatus />
      <PageTitle>Cursos</PageTitle>
      <LinkTabs
        label="Estado del curso"
        items={COURSE_TABS.map((t, i) => ({
          href: i === 0 ? "/panel/cursos" : `/panel/cursos?estado=${t.param}`,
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

/** /panel/alumnos. */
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
            href: `/panel/alumnos${qs ? `?${qs.slice(1)}` : ""}`,
            label: "Todos",
            count: COUNT,
            active: !onlyStale,
          },
          {
            href: `/panel/alumnos?vista=sin-avance${qs}`,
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

/** /panel/calificar: cola a la izquierda, la entrega abierta y el formulario a la derecha. */
export function CalificarSkeleton() {
  return (
    <>
      <LoadingStatus />
      <div className="flex flex-col gap-3">
        <Breadcrumb items={[{ label: "Pendientes", href: "/panel" }, { label: "Calificar" }]} />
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

/** /panel/ayuda (consultas) o ?vista=soporte (sin datos: es la página real). */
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
            href: "/panel/ayuda",
            label: "Consultas de alumnos",
            icon: MessageSquare,
            count: support ? undefined : COUNT,
            active: !support,
          },
          {
            href: "/panel/ayuda?vista=soporte",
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

/** Cabecera del layout de /panel/cursos/[slug]: ruta, título, acciones y pestañas. */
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
            { label: "Cursos", href: "/panel/cursos" },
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

/** /panel/cursos/[slug]/informacion. */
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

/** /panel/cursos/[slug]/contenido (ContentBuilder). */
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
            <Link href={`/panel/cursos/${slug}/grupos`} className="font-medium underline">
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

/** /panel/cursos/[slug]/evaluaciones (EvaluationsEditor). */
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

/** /panel/cursos/[slug]/grupos. */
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

/* ---------------------------------- Pagos ---------------------------------- */

const STAT_TITLES_PAGOS = ["Por confirmar", "Observados", "Reservas por vencer"];

function ReservationBones({ rows }: { rows: number }) {
  return range(rows).map((i) => (
    <Row key={i}>
      <Cell className={RESERVATION_COLS.student}>
        <PersonBone i={i} />
      </Cell>
      <Cell className={cn(RESERVATION_COLS.course, "text-[14px]")}>
        <TextBone w={widthAt(i, 1)} />
      </Cell>
      <Cell className={cn(RESERVATION_COLS.due, "text-[14px]")}>
        <TextBone w="7em" />
      </Cell>
      <Cell className={RESERVATION_COLS.action}>
        <Bone className="h-9 w-[100px] rounded-[var(--radius-sm)]" />
      </Cell>
    </Row>
  ));
}

/** /panel/pagos (P10–P13): cabecera y pestañas reales; la pestaña activa, con huesos. */
export function PagosSkeleton({
  estado,
  payments,
  reservations,
}: {
  estado: string | null;
  payments?: number;
  reservations?: number;
}) {
  const tab = paymentsTab(estado);
  const reservationRows = reservations === undefined ? 2 : Math.min(reservations, PENDING_ROWS);
  return (
    <>
      <LoadingStatus />
      <div className="flex flex-col gap-1">
        <Eyebrow>Organización</Eyebrow>
        <PageTitle>Pagos</PageTitle>
      </div>
      <LinkTabs
        label="Estado de los pagos"
        items={paymentsTabItems(tab, (k) =>
          k === "por-confirmar" && payments !== undefined ? payments : COUNT,
        )}
      />

      {tab === "por-confirmar" && (
        <>
          <StatBones titles={STAT_TITLES_PAGOS} />
          <PaymentsBones count={payments} />
          <PanelGroup
            title="Reservas sin comprobante"
            headerClassName={ACTION_HEADER}
            aside={reservations === 0 ? undefined : <InlineBone w="1em" />}
            action={
              <Link
                href="/panel/pagos?estado=vencidos"
                className={buttonVariants({ variant: "secondary" })}
              >
                Ver vencidas
              </Link>
            }
          >
            <DataTable minWidth={RESERVATIONS_MIN_WIDTH} head={<ReservationsHead />}>
              {reservationRows === 0 && <EmptyRow>Todas las reservas tienen comprobante.</EmptyRow>}
              <ReservationBones rows={reservationRows} />
            </DataTable>
          </PanelGroup>
        </>
      )}

      {tab === "vencidos" && (
        <PanelGroup title="Reservas vencidas" aside={<InlineBone w="1em" />}>
          <DataTable minWidth={RESERVATIONS_MIN_WIDTH} head={<ReservationsHead />}>
            <ReservationBones rows={TYPICAL_ROWS} />
          </DataTable>
        </PanelGroup>
      )}

      {tab === "observados" && (
        <PanelGroup title="Esperando un nuevo comprobante" aside={<InlineBone w="1em" />}>
          <DataTable minWidth={OBSERVED_MIN_WIDTH} head={<ObservedHead />}>
            {range(TYPICAL_ROWS).map((i) => (
              <Row key={i}>
                <Cell className={OBSERVED_COLS.student}>
                  <PersonBone i={i} />
                </Cell>
                <Cell className={cn(OBSERVED_COLS.course, "text-[14px]")}>
                  <TextBone w={widthAt(i, 1)} />
                </Cell>
                <Cell className={cn(OBSERVED_COLS.reason, "text-[14px]")}>
                  <TextBone w={widthAt(i, 2)} />
                </Cell>
                <Cell className={cn(OBSERVED_COLS.when, "text-[14px]")}>
                  <TextBone w="5em" />
                </Cell>
                <Cell className={OBSERVED_COLS.state}>
                  <BadgeBone w="w-[92px]" />
                </Cell>
                <Cell className={OBSERVED_COLS.menu}>
                  <Bone className="size-10 rounded-[var(--radius-sm)]" />
                </Cell>
              </Row>
            ))}
          </DataTable>
        </PanelGroup>
      )}

      {tab === "confirmados" && (
        <PanelGroup title={<InlineBone w="11em" />} aside={<InlineBone w="8em" />}>
          <DataTable minWidth={CONFIRMED_MIN_WIDTH} head={<ConfirmedHead />}>
            {range(TYPICAL_ROWS).map((i) => (
              <Row key={i}>
                <Cell className={CONFIRMED_COLS.student}>
                  <PersonBone i={i} />
                </Cell>
                <Cell className={cn(CONFIRMED_COLS.course, "text-[14px]")}>
                  <TextBone w={widthAt(i, 1)} />
                </Cell>
                <Cell className={cn(CONFIRMED_COLS.amount, "font-mono text-[14px] font-medium")}>
                  <TextBone w="6em" />
                </Cell>
                <Cell className={cn(CONFIRMED_COLS.method, "text-[14px]")}>
                  <TextBone w={widthAt(i, 3)} />
                </Cell>
                <Cell className={CONFIRMED_COLS.receipt}>
                  <BadgeBone w="w-[124px]" />
                </Cell>
                <Cell className={CONFIRMED_COLS.menu} />
              </Row>
            ))}
          </DataTable>
        </PanelGroup>
      )}
    </>
  );
}

/* ------------------------------- Certificados ------------------------------- */

/** Mismos topes que `org-certificates.service.ts` (READY_TAKE, RECENT_TAKE, ISSUED_TAKE). */
const READY_TAKE = 50;
const RECENT_TAKE = 5;
const ISSUED_TAKE = 50;

function IssuedBones({ rows }: { rows: number }) {
  if (rows === 0) return <EmptyRow>&nbsp;</EmptyRow>;
  return range(rows).map((i) => (
    <Row key={i}>
      <Cell className={ISSUED_COLS.student}>
        <PersonBone i={i} />
      </Cell>
      <Cell className={cn(ISSUED_COLS.course, "text-[14px]")}>
        <TextBone w={widthAt(i, 1)} />
      </Cell>
      <Cell className={cn(ISSUED_COLS.code, "font-mono text-[13px]")}>
        <TextBone w="13ch" />
      </Cell>
      <Cell className={cn(ISSUED_COLS.issued, "text-[14px]")}>
        <TextBone w="7em" />
      </Cell>
      <Cell className={ISSUED_COLS.state}>
        <BadgeBone w="w-[72px]" />
      </Cell>
      <Cell className={ISSUED_COLS.action}>
        <Bone className="h-11 w-[96px] rounded-[var(--radius-sm)]" />
      </Cell>
    </Row>
  ));
}

/** /panel/certificados (P8–P8i): cabecera, «Exportar» y pestañas reales; las tablas con huesos. */
export function CertificadosSkeleton({
  estado,
  counts,
}: {
  estado: string | null;
  counts?: { toIssue: number; issued: number; revoked: number };
}) {
  const tab = certificatesTab(estado);
  const tabCount = (k: string) =>
    counts === undefined
      ? COUNT
      : k === "por-emitir"
        ? counts.toIssue
        : k === "emitidos"
          ? counts.issued
          : counts.revoked;
  const readyRows = counts === undefined ? TYPICAL_ROWS : Math.min(counts.toIssue, READY_TAKE);

  return (
    <>
      <LoadingStatus />
      <div className="flex flex-col gap-1">
        <Eyebrow>Organización</Eyebrow>
        <PageTitle actions={<ExportButton href={`/panel/certificados/exportar?estado=${tab}`} />}>
          Certificados
        </PageTitle>
      </div>
      <LinkTabs label="Estado de los certificados" items={certificatesTabItems(tab, tabCount)} />

      {tab === "por-emitir" ? (
        <>
          <PanelGroup
            title="Listos para emitir"
            headerClassName={ACTION_HEADER}
            aside={readyRows > 0 ? READY_ASIDE : undefined}
            action={
              <Button disabled={readyRows === 0}>
                <Award aria-hidden className="size-4" />
                {counts === undefined ? <InlineBone w="9em" /> : issueLabel(readyRows)}
              </Button>
            }
          >
            <DataTable
              minWidth={READY_MIN_WIDTH}
              head={
                <ReadyHead
                  checkbox={<Checkbox label="Seleccionar todos" checked={readyRows > 0} disabled />}
                />
              }
            >
              {readyRows === 0 && <EmptyRow>Nadie más cumple las condiciones por ahora.</EmptyRow>}
              {range(readyRows).map((i) => (
                <Row key={i} className="bg-muted/70">
                  <Cell className={READY_COLS.check}>
                    <Checkbox label="Seleccionar" checked disabled />
                  </Cell>
                  <Cell className={READY_COLS.student}>
                    <PersonBone i={i} />
                  </Cell>
                  <Cell className={cn(READY_COLS.course, "text-[14px]")}>
                    <TextBone w={widthAt(i, 1)} />
                  </Cell>
                  <Cell className={cn(READY_COLS.grade, "font-mono text-[14px] font-medium")}>
                    <TextBone w="5ch" />
                  </Cell>
                  <Cell className={READY_COLS.conditions}>
                    <BadgeBone w="w-[124px]" />
                  </Cell>
                  <Cell className={READY_COLS.menu}>
                    <Bone className="size-10 rounded-[var(--radius-sm)]" />
                  </Cell>
                </Row>
              ))}
            </DataTable>
          </PanelGroup>
          <PanelGroup title="Emitidos recientes">
            <DataTable minWidth={ISSUED_MIN_WIDTH} head={<IssuedHead />}>
              <IssuedBones
                rows={counts === undefined ? RECENT_TAKE : Math.min(counts.issued, RECENT_TAKE)}
              />
            </DataTable>
          </PanelGroup>
        </>
      ) : (
        <PanelGroup
          title={
            counts === undefined ? (
              <InlineBone w="7em" />
            ) : (
              issuedTitle(tab === "revocados" ? counts.revoked : counts.issued, tab === "revocados")
            )
          }
        >
          <DataTable minWidth={ISSUED_MIN_WIDTH} head={<IssuedHead />}>
            <IssuedBones
              rows={
                counts === undefined
                  ? TYPICAL_ROWS
                  : Math.min(tab === "revocados" ? counts.revoked : counts.issued, ISSUED_TAKE)
              }
            />
          </DataTable>
        </PanelGroup>
      )}
    </>
  );
}

/** P3r · Editar recurso: la misma página con `data = null` (huesos donde va el dato). */
export function RecursoSkeleton({ slug }: { slug: string }) {
  return <ResourceEditor slug={slug} data={null} />;
}

/** /panel/configuracion (P9g, P9, P9p, P9c): el mismo componente sin datos. */
export function ConfiguracionSkeleton({
  seccion,
  hints,
}: {
  seccion: string | null;
  hints?: SettingsHints;
}) {
  return (
    <>
      <LoadingStatus />
      <OrgSettingsView tab={settingsTab(seccion)} settings={null} hints={hints} />
    </>
  );
}

/** /panel/equipo (P15): el mismo componente sin datos. */
export function EquipoSkeleton({ vista, hints }: { vista: string | null; hints?: TeamHints }) {
  return (
    <>
      <LoadingStatus />
      <TeamView tab={teamTab(vista)} data={null} hints={hints} />
    </>
  );
}
