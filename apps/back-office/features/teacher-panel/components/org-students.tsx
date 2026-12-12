"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import { AlertTriangle, ChevronDown, CircleCheck, FileText, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge, type StatusTone } from "@/components/avala/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { BadgeBone, Bone, InlineBone, TextBone, widthAt } from "@/components/ui/skeleton";
import { ORG_STUDENTS_PAGE } from "@/lib/org-students-page";
import { cn } from "@/lib/utils";
import type {
  FileEnrollmentState,
  OrgStudentsTab,
  PersonState,
  StudentFile,
} from "@/server/services/org-students.service";
import {
  enrollInCourseAction,
  getStudentFileAction,
  resendStudentAccessAction,
} from "../org-actions";
import { Backdrop, DialogHead, Field, INPUT, SHEET_POPUP } from "./dialog-parts";
import { ImportStudentsDialog } from "./import-students";
import {
  Cell,
  DataTable,
  EmptyRow,
  Eyebrow,
  LinkTabs,
  ListCard,
  PageTitle,
  PanelGroup,
  PersonCell,
  Row,
} from "./panel-ui";
import { RowMenu } from "./row-menu";

/**
 * P16 · Alumnos de la organización (Figma 07) con la ficha lateral P16f. Con `data = null` es su
 * propio skeleton (CLAUDE.md, 1:1).
 */

export interface OrgStudentsViewRow {
  userId: string;
  name: string;
  dni: string;
  courses: string;
  certificates: number;
  lastSeen: string;
  state: PersonState;
}

export interface OrgStudentsViewData {
  orgName: string;
  rows: OrgStudentsViewRow[];
  total: number;
  counts: Record<OrgStudentsTab, number>;
  page: number;
  pages: number;
  inviteCourses: { id: string; title: string; groups: { id: string; label: string }[] }[];
}

export const ORG_STUDENT_TABS: {
  key: OrgStudentsTab;
  label: string;
  icon: typeof CircleCheck;
  title: string;
}[] = [
  { key: "todos", label: "Todos", icon: CircleCheck, title: "alumnos" },
  {
    key: "pago-pendiente",
    label: "Pago pendiente",
    icon: AlertTriangle,
    title: "con pago pendiente",
  },
  { key: "sin-acceso", label: "Sin acceso", icon: AlertTriangle, title: "sin acceso" },
];

const PERSON_BADGE: Record<PersonState, { label: string; tone: StatusTone }> = {
  ok: { label: "Con acceso", tone: "success" },
  "to-confirm": { label: "Por confirmar", tone: "warning" },
  observed: { label: "Observado", tone: "danger" },
  reserved: { label: "Reservado", tone: "neutral" },
  expired: { label: "Reserva vencida", tone: "neutral" },
};

const FILE_BADGE: Record<FileEnrollmentState, { label: string; tone: StatusTone }> = {
  in_progress: { label: "En curso", tone: "info" },
  finished: { label: "Finalizado", tone: "success" },
  "to-confirm": { label: "Por confirmar", tone: "warning" },
  observed: { label: "Observado", tone: "danger" },
  reserved: { label: "Reservado", tone: "neutral" },
  expired: { label: "Vencido", tone: "neutral" },
};

const PAY_BADGE = {
  confirmed: { label: "Confirmado", tone: "success" },
  "to-confirm": { label: "Por confirmar", tone: "warning" },
  observed: { label: "Observado", tone: "danger" },
} as const;

const CERT_BADGE = {
  VALID: { label: "Válido", tone: "success" },
  EXPIRED: { label: "Vencido", tone: "neutral" },
  REVOKED: { label: "Revocado", tone: "danger" },
} as const;

const COLS = {
  student: "flex-1",
  courses: "w-[260px]",
  certs: "w-[110px]",
  seen: "w-[130px]",
  state: "w-[150px]",
  menu: "w-10 justify-end",
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Sin datos: filas típicas de una página. */
const TYPICAL_ROWS = 10;

export function OrgStudentsView({
  data,
  tab: tabParam,
  q,
  orgName,
  totalHint,
}: {
  data: OrgStudentsViewData | null;
  tab: string | null;
  q: string | null;
  /** Skeleton: el nombre ya lo sabe el marco. */
  orgName?: string;
  /** Skeleton: alumnos de la organización (lo sabe el marco; vale para «Todos», página 1). */
  totalHint?: number;
}) {
  const tab = ORG_STUDENT_TABS.find((t) => t.key === tabParam) ?? ORG_STUDENT_TABS[0]!;
  const [fileOf, setFileOf] = useState<string | null>(null);
  const [invite, setInvite] = useState<{
    id: string;
    title: string;
    groups: { id: string; label: string }[];
  } | null>(null);
  const query = (q ?? "").trim();
  const total = tab.key === "todos" && !query ? totalHint : undefined;
  const pager = data
    ? { page: data.page, pages: data.pages }
    : total !== undefined
      ? { page: 1, pages: Math.max(1, Math.ceil(total / ORG_STUDENTS_PAGE)) }
      : null;
  const qs = (over: { tab?: string; page?: number }) => {
    const p = new URLSearchParams();
    const t = over.tab ?? tab.key;
    if (t !== "todos") p.set("vista", t);
    if (query) p.set("q", query);
    if (over.page && over.page > 1) p.set("pagina", String(over.page));
    const s = p.toString();
    return s ? `/panel/alumnos?${s}` : "/panel/alumnos";
  };

  return (
    <>
      <div className="flex flex-col gap-1">
        <Eyebrow>{data?.orgName ?? orgName ?? <InlineBone w="8em" />}</Eyebrow>
        <PageTitle
          actions={
            <InviteMenu courses={data?.inviteCourses ?? null} onPick={(c) => setInvite(c)} />
          }
        >
          Alumnos
        </PageTitle>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <LinkTabs
            label="Vista"
            items={ORG_STUDENT_TABS.map((t) => ({
              href: qs({ tab: t.key }),
              label: t.label,
              icon: t.icon,
              count: data ? (
                data.counts[t.key]
              ) : t.key === "todos" && totalHint !== undefined ? (
                totalHint
              ) : (
                <InlineBone w="1em" />
              ),
              active: t === tab,
            }))}
          />
        </div>
      </div>

      <PanelGroup
        title={
          data ? (
            query ? (
              `Resultados para «${query}»`
            ) : (
              `${data.total} ${tab.key === "todos" ? (data.total === 1 ? "alumno" : "alumnos") : tab.title}`
            )
          ) : total !== undefined ? (
            `${total} ${total === 1 ? "alumno" : "alumnos"}`
          ) : (
            <InlineBone w="6em" />
          )
        }
        headerClassName="min-h-[52px] py-1.5"
        action={
          <form
            action="/panel/alumnos"
            className="bg-popover border-input focus-within:ring-ring flex h-9 w-[220px] items-center gap-2 rounded-[var(--radius-sm)] border px-3 focus-within:ring-2"
          >
            {tab.key !== "todos" && <input type="hidden" name="vista" value={tab.key} />}
            <Search aria-hidden className="text-muted-foreground size-[15px] shrink-0" />
            <label htmlFor="org-alumnos-q" className="sr-only">
              Buscar alumno
            </label>
            <input
              id="org-alumnos-q"
              name="q"
              type="search"
              defaultValue={query}
              placeholder="Nombre, DNI o correo"
              className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[14px] outline-none"
            />
          </form>
        }
      >
        <DataTable
          minWidth="min-w-[860px]"
          head={
            <>
              <Cell head className={COLS.student}>
                Alumno
              </Cell>
              <Cell head className={COLS.courses}>
                Cursos
              </Cell>
              <Cell head className={COLS.certs}>
                Certificados
              </Cell>
              <Cell head className={COLS.seen}>
                Último acceso
              </Cell>
              <Cell head className={COLS.state}>
                Estado
              </Cell>
              <Cell head className={COLS.menu} />
            </>
          }
        >
          {data === null && total === 0 ? (
            <EmptyRow>Aún no hay alumnos. Invítalos desde un curso.</EmptyRow>
          ) : data === null ? (
            range(total === undefined ? TYPICAL_ROWS : Math.min(total, ORG_STUDENTS_PAGE)).map(
              (i) => (
                <Row key={i}>
                  <Cell className={COLS.student}>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                      <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
                      <TextBone className="font-mono text-[12px]" w="7em" />
                    </div>
                  </Cell>
                  <Cell className={cn(COLS.courses, "text-[14px]")}>
                    <TextBone w={widthAt(i + 1, 2)} />
                  </Cell>
                  <Cell className={cn(COLS.certs, "font-mono text-[13px]")}>
                    <TextBone w="1em" />
                  </Cell>
                  <Cell className={cn(COLS.seen, "text-[14px]")}>
                    <TextBone w="5em" />
                  </Cell>
                  <Cell className={COLS.state}>
                    <BadgeBone w="w-[96px]" />
                  </Cell>
                  <Cell className={COLS.menu}>
                    <Bone className="size-10 rounded-[var(--radius-sm)]" />
                  </Cell>
                </Row>
              ),
            )
          ) : data.rows.length === 0 ? (
            <EmptyRow>
              {query
                ? "Nadie coincide con la búsqueda."
                : tab.key === "todos"
                  ? "Aún no hay alumnos. Invítalos desde un curso."
                  : tab.key === "pago-pendiente"
                    ? "No hay pagos pendientes."
                    : "Nadie se quedó sin acceso."}
            </EmptyRow>
          ) : (
            data.rows.map((r) => (
              <Row key={r.userId} className="hover:bg-muted/60 cursor-pointer transition-colors">
                <Cell className={COLS.student}>
                  <button
                    type="button"
                    onClick={() => setFileOf(r.userId)}
                    className="min-w-0 text-left"
                  >
                    <PersonCell name={r.name} sub={r.dni} />
                  </button>
                </Cell>
                <Cell className={cn(COLS.courses, "text-foreground text-[14px]")}>
                  <span className="truncate">{r.courses}</span>
                </Cell>
                <Cell className={cn(COLS.certs, "text-foreground font-mono text-[13px]")}>
                  {r.certificates > 0 ? r.certificates : "—"}
                </Cell>
                <Cell className={cn(COLS.seen, "text-muted-foreground text-[14px]")}>
                  {r.lastSeen}
                </Cell>
                <Cell className={COLS.state}>
                  <StatusBadge {...PERSON_BADGE[r.state]} />
                </Cell>
                <Cell className={COLS.menu}>
                  <RowMenu
                    label={`Acciones de ${r.name}`}
                    items={[
                      { label: "Ver ficha", onSelect: () => setFileOf(r.userId) },
                      ...(r.state === "to-confirm" || r.state === "observed"
                        ? [{ label: "Revisar pago", href: "/panel/pagos" }]
                        : []),
                    ]}
                  />
                </Cell>
              </Row>
            ))
          )}
        </DataTable>
      </PanelGroup>

      {pager && pager.pages > 1 && (
        <nav aria-label="Páginas" className="flex items-center justify-end gap-2">
          <span className="text-muted-foreground mr-auto text-[12px] tracking-[0.01em]">
            Página {pager.page} de {pager.pages}
          </span>
          <Link
            aria-disabled={pager.page <= 1}
            href={qs({ page: pager.page - 1 })}
            className={cn(
              buttonVariants({ variant: "secondary", size: "sm" }),
              pager.page <= 1 && "pointer-events-none opacity-50",
            )}
          >
            Anterior
          </Link>
          <Link
            aria-disabled={pager.page >= pager.pages}
            href={qs({ page: pager.page + 1 })}
            className={cn(
              buttonVariants({ variant: "secondary", size: "sm" }),
              pager.page >= pager.pages && "pointer-events-none opacity-50",
            )}
          >
            Siguiente
          </Link>
        </nav>
      )}

      <StudentFileSheet key={fileOf ?? "cerrado"} userId={fileOf} onClose={() => setFileOf(null)} />
      {invite && (
        <ImportStudentsDialog
          key={invite.id}
          mode="manual"
          onClose={() => setInvite(null)}
          courseId={invite.id}
          courseTitle={invite.title}
          groups={invite.groups}
          defaultGroupId={null}
        />
      )}
    </>
  );
}

function InviteMenu({
  courses,
  onPick,
}: {
  courses: OrgStudentsViewData["inviteCourses"] | null;
  onPick: (c: OrgStudentsViewData["inviteCourses"][number]) => void;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger disabled={!courses || courses.length === 0} className={buttonVariants()}>
        <Plus aria-hidden className="size-4" />
        Invitar alumnos
        <ChevronDown aria-hidden className="size-4 opacity-70" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={4} align="end" className="z-50">
          <Menu.Popup className="bg-popover border-border max-h-[320px] min-w-[260px] overflow-y-auto rounded-[var(--radius-md)] border p-1 shadow-[0_8px_24px_rgba(28,28,26,0.12)]">
            <p className="text-muted-foreground px-3 py-2 text-[12px] tracking-[0.01em]">
              ¿A qué curso?
            </p>
            {courses?.map((c) => (
              <Menu.Item
                key={c.id}
                onClick={() => onPick(c)}
                className="text-foreground data-[highlighted]:bg-muted flex h-9 cursor-pointer items-center rounded-[var(--radius-sm)] px-3 text-[14px] outline-none"
              >
                <span className="truncate">{c.title}</span>
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/* ------------------------------ P16f · Ficha del alumno ------------------------------ */

function FileGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <PanelGroup title={title}>
      <ListCard className="flex flex-col py-1">{children}</ListCard>
    </PanelGroup>
  );
}

function FileItem({
  title,
  detail,
  badge,
  action,
}: {
  title: React.ReactNode;
  detail: React.ReactNode;
  badge?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[60px] items-center gap-3 px-4 py-2">
      <span className="flex min-w-0 flex-1 flex-col leading-[1.45]">
        <span className="text-foreground truncate text-[14px] font-medium">{title}</span>
        <span className="text-muted-foreground truncate text-[14px]">{detail}</span>
      </span>
      {badge}
      {action}
    </div>
  );
}

function StudentFileSheet({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const router = useRouter();
  const [file, setFile] = useState<StudentFile | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!userId) return;
    let live = true;
    void getStudentFileAction(userId).then((r) => {
      if (!live) return;
      if (!r.success) {
        toast.error(r.error);
        onClose();
        return;
      }
      setFile(r.data);
    });
    return () => {
      live = false;
    };
  }, [userId, onClose]);

  function resend() {
    if (!file?.resendEnrollmentId) return;
    const id = file.resendEnrollmentId;
    start(async () => {
      const r = await resendStudentAccessAction(id);
      if (!r.success) toast.error(r.error);
      else toast.success(`Reenviamos el acceso a ${file.name}`);
    });
  }

  return (
    <Dialog.Root
      open={userId !== null}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <Dialog.Portal>
        <Backdrop />
        <Dialog.Popup className={SHEET_POPUP}>
          <DialogHead
            title={file?.name ?? "Ficha del alumno"}
            description={file ? file.contact : <InlineBone w="16em" />}
          />

          {file ? (
            <>
              <FileGroup title="Matrículas">
                {file.enrollments.length === 0 ? (
                  <FileItem title="Sin matrículas" detail="—" />
                ) : (
                  file.enrollments.map((e) => (
                    <FileItem
                      key={e.id}
                      title={e.courseTitle}
                      detail={e.detail}
                      badge={<StatusBadge {...FILE_BADGE[e.state]} />}
                    />
                  ))
                )}
              </FileGroup>
              {file.payments.length > 0 && (
                <FileGroup title="Pagos">
                  {file.payments.map((p) => (
                    <FileItem
                      key={p.enrollmentId}
                      title={p.title}
                      detail={p.detail}
                      badge={<StatusBadge {...PAY_BADGE[p.state]} />}
                      action={
                        p.receiptNumber ? (
                          <a
                            href={`/api/recibos/${p.enrollmentId}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Recibo ${p.receiptNumber}`}
                            title="Ver recibo"
                            className="text-foreground hover:bg-accent flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)]"
                          >
                            <FileText aria-hidden className="size-4" />
                          </a>
                        ) : undefined
                      }
                    />
                  ))}
                </FileGroup>
              )}
              {file.certificates.length > 0 && (
                <FileGroup title="Certificados">
                  {file.certificates.map((c) => (
                    <FileItem
                      key={c.code}
                      title={<span className="font-mono text-[14px]">{c.code}</span>}
                      detail={c.detail}
                      badge={<StatusBadge {...CERT_BADGE[c.state]} />}
                    />
                  ))}
                </FileGroup>
              )}
              {enrolling && (
                <EnrollForm
                  file={file}
                  onDone={() => {
                    setEnrolling(false);
                    setFile(null);
                    void getStudentFileAction(file.userId).then(
                      (r) => r.success && setFile(r.data),
                    );
                    router.refresh();
                  }}
                  onCancel={() => setEnrolling(false)}
                />
              )}
            </>
          ) : (
            ["Matrículas", "Pagos", "Certificados"].map((t, g) => (
              <FileGroup key={t} title={t}>
                {range(g === 2 ? 1 : 2).map((i) => (
                  <div key={i} className="flex min-h-[60px] items-center gap-3 px-4 py-2">
                    <span className="flex min-w-0 flex-1 flex-col leading-[1.45]">
                      <TextBone className="text-[14px]" w={widthAt(i + g, 2)} />
                      <TextBone className="text-[14px]" w="75%" />
                    </span>
                    <BadgeBone w="w-[84px]" />
                  </div>
                ))}
              </FileGroup>
            ))
          )}

          <div className="mt-auto flex flex-col gap-3">
            <p className="text-muted-foreground text-[12px] leading-[1.45] tracking-[0.01em]">
              Los cambios en matrículas, pagos y certificados quedan en el historial de la
              organización.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="secondary"
                disabled={!file?.resendEnrollmentId || pending}
                onClick={resend}
              >
                Reenviar acceso
              </Button>
              <Button
                disabled={!file || file.otherCourses.length === 0 || enrolling}
                onClick={() => setEnrolling(true)}
              >
                Matricular en otro curso
              </Button>
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function EnrollForm({
  file,
  onDone,
  onCancel,
}: {
  file: StudentFile;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [courseId, setCourseId] = useState(file.otherCourses[0]?.id ?? "");
  const course = file.otherCourses.find((c) => c.id === courseId);
  const [groupId, setGroupId] = useState(course?.groups[0]?.id ?? "");
  const [pending, start] = useTransition();

  return (
    <PanelGroup title="Matricular en otro curso">
      <ListCard className="flex flex-col gap-4 p-4">
        <Field label="Curso" htmlFor="enr-course">
          <select
            id="enr-course"
            className={INPUT}
            value={courseId}
            onChange={(e) => {
              setCourseId(e.target.value);
              const c = file.otherCourses.find((x) => x.id === e.target.value);
              setGroupId(c?.groups[0]?.id ?? "");
            }}
          >
            {file.otherCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Grupo"
          htmlFor="enr-group"
          hint="Queda matriculado sin pago: úsalo para becas o pagos recibidos por fuera."
        >
          <select
            id="enr-group"
            className={INPUT}
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
          >
            {course?.groups.length ? null : <option value="">Sin grupo</option>}
            {course?.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
          <Button
            disabled={!courseId || pending}
            onClick={() =>
              start(async () => {
                const r = await enrollInCourseAction(file.userId, courseId, groupId || null);
                if (!r.success) {
                  toast.error(r.error);
                  return;
                }
                toast.success(`Matriculaste a ${file.name}`);
                onDone();
              })
            }
          >
            {pending ? "Matriculando…" : "Matricular"}
          </Button>
        </div>
      </ListCard>
    </PanelGroup>
  );
}
