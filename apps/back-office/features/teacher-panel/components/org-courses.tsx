"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { BookOpen, FileText, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/avala/status-badge";
import { BadgeBone, Bone, InlineBone, TextBone, widthAt } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { COURSE_STATE_BADGE } from "../labels";
import {
  assignInstructorsAction,
  createDraftCourseAction,
  getAssignDataAction,
} from "../org-actions";
import type { AssignData, OrgCoursesData } from "@/server/services/course-admin.service";
import {
  Cell,
  DataTable,
  EmptyRow,
  Eyebrow,
  LinkTabs,
  ListCard,
  PageTitle,
  PanelGroup,
  ProgressMini,
  Row,
} from "./panel-ui";
import { Checkbox } from "./payments-to-confirm";
import { RowMenu } from "./row-menu";
import { Backdrop, CENTER_POPUP, DialogHead, INPUT } from "./dialog-parts";

/**
 * P2 · Cursos de la organización (Figma 07): docente de cada curso, borradores con lo que falta para
 * publicar y «Nuevo curso». Con `data = null` es su propio skeleton (CLAUDE.md, 1:1).
 */

export const ORG_COURSE_TABS = [
  { state: "published", param: "publicados", label: "Publicados", title: "Cursos publicados" },
  { state: "draft", param: "borradores", label: "Borradores", title: "Borradores" },
  { state: "archived", param: "archivados", label: "Archivados", title: "Cursos archivados" },
] as const;

const COLS = {
  course: "flex-1",
  students: "w-[110px]",
  progress: "w-[190px]",
  teacher: "w-[170px]",
  state: "w-[140px]",
  menu: "w-[96px] justify-end",
};
const MIN_WIDTH = "min-w-[900px]";
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function Head() {
  return (
    <>
      <Cell head className={COLS.course}>
        Curso
      </Cell>
      <Cell head className={COLS.students}>
        Alumnos
      </Cell>
      <Cell head className={COLS.progress}>
        Avance promedio
      </Cell>
      <Cell head className={COLS.teacher}>
        Docente
      </Cell>
      <Cell head className={COLS.state}>
        Estado
      </Cell>
      <Cell head className={COLS.menu} />
    </>
  );
}

export interface OrgCoursesHints {
  orgName: string;
  courseCounts: { published: number; draft: number };
}

export function OrgCoursesView({
  data,
  estado,
  hints,
}: {
  data: OrgCoursesData | null;
  estado: string | null;
  /** Solo en el skeleton: lo que el marco ya sabe (filas y nombre de la organización). */
  hints?: OrgCoursesHints | null;
}) {
  const tab = ORG_COURSE_TABS.find((t) => t.param === estado) ?? ORG_COURSE_TABS[0];
  const [assign, setAssign] = useState<string | null>(null);
  const closeAssign = () => setAssign(null);
  const known = (s: string): number | undefined =>
    data
      ? data.rows.filter((c) => c.state === s).length
      : s === "archived"
        ? undefined
        : hints?.courseCounts[s as "published" | "draft"];
  const count = (s: string) => known(s) ?? <InlineBone w="0.9em" />;
  const rows = data?.rows.filter((c) => c.state === tab.state) ?? null;
  const drafts = data ? data.rows.filter((c) => c.state === "draft") : null;
  // En Publicados, los borradores van debajo (Figma P2): lo pendiente de publicar a la vista.
  const draftCount = known("draft");
  const showDrafts = tab.state === "published" && (draftCount ?? 0) > 0;
  const boneRows = Math.min(known(tab.state) ?? 3, 8);
  const draftBones = Math.min(draftCount ?? 1, 8);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Eyebrow>{data ? data.orgName : (hints?.orgName ?? <InlineBone w="8em" />)}</Eyebrow>
        <PageTitle actions={<NewCourseButton disabled={!data} />}>Cursos</PageTitle>
      </div>
      <LinkTabs
        label="Estado del curso"
        items={ORG_COURSE_TABS.map((t, i) => ({
          href: i === 0 ? "/panel/cursos" : `/panel/cursos?estado=${t.param}`,
          label: t.label,
          icon: t.state === "published" ? BookOpen : t.state === "draft" ? FileText : undefined,
          count: count(t.state),
          active: t === tab,
        }))}
      />

      {tab.state === "draft" ? (
        <DraftsGroup rows={rows} bones={boneRows} onAssign={setAssign} />
      ) : (
        <PanelGroup
          title={tab.title}
          aside={
            tab.state === "published" ? (
              data ? (
                `${data.activeStudents} ${data.activeStudents === 1 ? "alumno activo" : "alumnos activos"}`
              ) : (
                <InlineBone w="7em" />
              )
            ) : rows ? (
              `${rows.length} ${rows.length === 1 ? "curso" : "cursos"}`
            ) : (
              <InlineBone w="3.5em" />
            )
          }
        >
          <DataTable minWidth={MIN_WIDTH} head={<Head />}>
            {(rows ? rows.length === 0 : boneRows === 0) ? (
              <EmptyRow>
                {tab.state === "archived"
                  ? "No hay cursos archivados."
                  : "Aún no hay cursos publicados. Crea uno con «Nuevo curso»."}
              </EmptyRow>
            ) : rows === null ? (
              range(boneRows).map((i) => <CourseRowBone key={i} i={i} />)
            ) : (
              rows.map((c) => (
                <Row key={c.id}>
                  <CourseCell slug={c.slug} title={c.title} sub={courseSub(c.hours, c.lessons)} />
                  <Cell className={cn(COLS.students, "text-foreground font-mono text-[13px]")}>
                    {c.students}
                  </Cell>
                  <Cell className={COLS.progress}>
                    <ProgressMini value={c.avgProgress} />
                  </Cell>
                  <Cell className={cn(COLS.teacher, "text-foreground text-[14px]")}>
                    <span className="truncate">{c.instructorName ?? "Sin asignar"}</span>
                  </Cell>
                  <Cell className={COLS.state}>
                    <StatusBadge {...COURSE_STATE_BADGE[c.state]} />
                  </Cell>
                  <Cell className={COLS.menu}>
                    <RowMenu
                      label={`Acciones de ${c.title}`}
                      items={[
                        {
                          label: "Editar información",
                          href: `/panel/cursos/${c.slug}/informacion`,
                        },
                        { label: "Editar contenido", href: `/panel/cursos/${c.slug}/contenido` },
                        { label: "Grupos y alumnos", href: `/panel/cursos/${c.slug}/grupos` },
                        { label: "Asignar docente", onSelect: () => setAssign(c.id) },
                      ]}
                    />
                  </Cell>
                </Row>
              ))
            )}
          </DataTable>
        </PanelGroup>
      )}

      {showDrafts && <DraftsGroup rows={drafts} bones={draftBones} onAssign={setAssign} />}

      <AssignTeacherDialog key={assign ?? "cerrado"} courseId={assign} onClose={closeAssign} />
    </>
  );
}

const courseSub = (hours: number, lessons: number) =>
  `${hours} h · ${lessons} ${lessons === 1 ? "lección" : "lecciones"}`;

function CourseCell({ slug, title, sub }: { slug: string; title: string; sub: React.ReactNode }) {
  return (
    <Cell className={COLS.course}>
      <Link
        href={`/panel/cursos/${slug}/contenido`}
        className="flex min-w-0 flex-col gap-0.5 leading-[1.3] hover:underline"
      >
        <span className="text-foreground truncate text-[14px] font-medium">{title}</span>
        <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">{sub}</span>
      </Link>
    </Cell>
  );
}

function CourseRowBone({ i }: { i: number }) {
  return (
    <Row>
      <Cell className={COLS.course}>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
          <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
          <TextBone className="text-[12px] tracking-[0.01em]" w="30%" />
        </div>
      </Cell>
      <Cell className={cn(COLS.students, "font-mono text-[13px]")}>
        <TextBone w="1.6em" />
      </Cell>
      <Cell className={COLS.progress}>
        <div className="flex items-center gap-2">
          <TextBone className="w-9 text-[12px] tracking-[0.01em]" w="70%" />
          <Bone className="h-1 w-16 rounded-full" />
        </div>
      </Cell>
      <Cell className={cn(COLS.teacher, "text-[14px]")}>
        <TextBone w={widthAt(i + 2, 3)} />
      </Cell>
      <Cell className={COLS.state}>
        <BadgeBone />
      </Cell>
      <Cell className={COLS.menu}>
        <Bone className="size-10 rounded-[var(--radius-sm)]" />
      </Cell>
    </Row>
  );
}

function DraftRowBone({ i }: { i: number }) {
  return (
    <Row>
      <Cell className={COLS.course}>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
          <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
          <TextBone className="text-[12px] tracking-[0.01em]" w="70%" />
        </div>
      </Cell>
      <Cell className={cn(COLS.students, "text-muted-foreground font-mono text-[13px]")}>—</Cell>
      <Cell className={cn(COLS.progress, "text-muted-foreground text-[13px]")}>—</Cell>
      <Cell className={cn(COLS.teacher, "text-[14px]")}>
        <TextBone w={widthAt(i + 2, 3)} />
      </Cell>
      <Cell className={COLS.state}>
        <StatusBadge {...COURSE_STATE_BADGE.draft} />
      </Cell>
      <Cell className={COLS.menu}>
        <Bone className="h-11 w-[78px] rounded-[var(--radius-sm)]" />
      </Cell>
    </Row>
  );
}

function DraftsGroup({
  rows,
  bones,
  onAssign,
}: {
  rows: OrgCoursesData["rows"] | null;
  bones: number;
  onAssign: (id: string) => void;
}) {
  return (
    <PanelGroup
      title="Borradores"
      aside={
        rows ? `${rows.length} ${rows.length === 1 ? "curso" : "cursos"}` : <InlineBone w="3.5em" />
      }
    >
      <DataTable minWidth={MIN_WIDTH} head={<Head />}>
        {(rows ? rows.length === 0 : bones === 0) ? (
          <EmptyRow>No hay borradores. Crea uno con «Nuevo curso».</EmptyRow>
        ) : rows === null ? (
          range(bones).map((i) => <DraftRowBone key={i} i={i} />)
        ) : (
          rows.map((c) => (
            <Row key={c.id}>
              <CourseCell
                slug={c.slug}
                title={c.title}
                sub={c.missing ? `Faltan: ${c.missing}` : "Listo para publicar"}
              />
              <Cell className={cn(COLS.students, "text-muted-foreground font-mono text-[13px]")}>
                —
              </Cell>
              <Cell className={cn(COLS.progress, "text-muted-foreground text-[13px]")}>—</Cell>
              <Cell className={cn(COLS.teacher, "text-foreground text-[14px]")}>
                <button
                  type="button"
                  onClick={() => onAssign(c.id)}
                  className="truncate text-left hover:underline"
                >
                  {c.instructorName ?? "Sin asignar"}
                </button>
              </Cell>
              <Cell className={COLS.state}>
                <StatusBadge {...COURSE_STATE_BADGE.draft} />
              </Cell>
              <Cell className={COLS.menu}>
                <Link
                  href={`/panel/cursos/${c.slug}/informacion`}
                  className={buttonVariants({ variant: "secondary" })}
                >
                  Seguir
                </Link>
              </Cell>
            </Row>
          ))
        )}
      </DataTable>
    </PanelGroup>
  );
}

function NewCourseButton({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={disabled || pending}
      onClick={() =>
        start(async () => {
          const r = await createDraftCourseAction();
          if (!r.success) {
            toast.error(r.error);
            return;
          }
          router.push(`/panel/cursos/${r.data.slug}/informacion`);
        })
      }
    >
      <Plus aria-hidden className="size-4" />
      {pending ? "Creando…" : "Nuevo curso"}
    </Button>
  );
}

/* ------------------------------ P2a · Asignar docente ------------------------------ */

const SAME = "__same__";

export function AssignTeacherDialog({
  courseId,
  onClose,
}: {
  courseId: string | null;
  onClose: () => void;
}) {
  const [data, setData] = useState<AssignData | null>(null);
  const [owner, setOwner] = useState<string>("");
  const [groups, setGroups] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const router = useRouter();

  // Carga los datos al abrir; el padre remonta el diálogo por curso (key).
  useEffect(() => {
    if (!courseId) return;
    let live = true;
    void getAssignDataAction(courseId).then((r) => {
      if (!live) return;
      if (!r.success) {
        toast.error(r.error);
        onClose();
        return;
      }
      setData(r.data);
      setOwner(r.data.instructorId);
      setGroups(
        Object.fromEntries(
          r.data.groups.map((g) => [
            g.id,
            g.instructorId && g.instructorId !== r.data.instructorId ? g.instructorId : SAME,
          ]),
        ),
      );
    });
    return () => {
      live = false;
    };
  }, [courseId, onClose]);

  const ownerName = data?.team.find((t) => t.userId === owner)?.name ?? "";

  function submit() {
    if (!data) return;
    start(async () => {
      const r = await assignInstructorsAction(data.courseId, {
        instructorId: owner,
        groups: data.groups.map((g) => ({
          groupId: g.id,
          instructorId: groups[g.id] === SAME ? null : (groups[g.id] ?? null),
        })),
      });
      if (!r.success) {
        toast.error(r.error);
        return;
      }
      toast.success(`Asignaste a ${ownerName}`);
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog.Root
      open={courseId !== null}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <Dialog.Portal>
        <Backdrop />
        <Dialog.Popup className={cn(CENTER_POPUP, "max-w-[640px]")}>
          <DialogHead
            title="Asignar docente"
            description={data ? data.courseTitle : <InlineBone w="10em" />}
          />

          <PanelGroup title="Responsable del contenido">
            <ListCard className="flex flex-col py-1">
              {data
                ? data.team.map((t) => {
                    const on = t.userId === owner;
                    return (
                      <label
                        key={t.userId}
                        className="hover:bg-muted/60 flex min-h-16 cursor-pointer items-center gap-3 px-4 py-2"
                      >
                        <Checkbox
                          size="sm"
                          checked={on}
                          label={`Elegir a ${t.name}`}
                          onChange={() => setOwner(t.userId)}
                        />
                        <span className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-[12px] font-medium">
                          {t.initials}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                          <span className="text-foreground truncate text-[15px] font-medium">
                            {t.name}
                          </span>
                          <span className="text-muted-foreground truncate text-[14px]">
                            {t.roleLabel} · {t.load}
                          </span>
                        </span>
                        {on && <StatusBadge label="Elegido" tone="info" />}
                      </label>
                    );
                  })
                : range(3).map((i) => (
                    <div key={i} className="flex min-h-16 items-center gap-3 px-4 py-2">
                      <Bone className="size-5 rounded-[6px]" />
                      <Bone className="size-8 rounded-full" />
                      <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                        <TextBone className="text-[15px]" w={widthAt(i, 2)} />
                        <TextBone className="text-[14px]" w="9em" />
                      </span>
                    </div>
                  ))}
              <Link
                href="/panel/equipo"
                className="text-foreground px-4 py-3 text-[14px] font-medium underline underline-offset-2"
              >
                + Invitar a un docente nuevo
              </Link>
            </ListCard>
          </PanelGroup>

          {data && data.groups.length > 0 && (
            <PanelGroup title="Docente por grupo">
              <ListCard className="grid gap-4 p-4 sm:grid-cols-2">
                {data.groups.map((g) => {
                  const v = groups[g.id] ?? SAME;
                  const name = data.team.find((t) => t.userId === v)?.name;
                  return (
                    <div key={g.id} className="flex min-w-0 flex-col gap-1.5">
                      <label
                        htmlFor={`g-${g.id}`}
                        className="text-foreground truncate text-[14px] font-medium"
                      >
                        {g.label}
                      </label>
                      <select
                        id={`g-${g.id}`}
                        className={INPUT}
                        value={v}
                        onChange={(e) => setGroups((s) => ({ ...s, [g.id]: e.target.value }))}
                      >
                        <option value={SAME}>Igual que el curso</option>
                        {data.team.map((t) => (
                          <option key={t.userId} value={t.userId}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
                        {v === SAME
                          ? `${ownerName || "El responsable"} dicta las sesiones y califica.`
                          : `${name ?? "Esta persona"} solo ve este grupo, no el contenido de otros.`}
                      </p>
                    </div>
                  );
                })}
              </ListCard>
            </PanelGroup>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <p className="text-muted-foreground min-w-[200px] flex-1 text-[12px] tracking-[0.01em]">
              Le avisamos por correo. No verá pagos ni certificados del curso.
            </p>
            <Dialog.Close className={buttonVariants({ variant: "secondary" })}>
              Cancelar
            </Dialog.Close>
            <Button disabled={!data || !owner || pending} onClick={submit}>
              {pending ? "Asignando…" : "Asignar"}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
