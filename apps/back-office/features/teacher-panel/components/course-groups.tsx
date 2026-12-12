"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Plus,
  RefreshCw,
  Search,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { StatusBadge, type StatusTone } from "@/components/avala/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { BadgeBone, Bone, InlineBone, TextBone, widthAt } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { EditionRow, EditionState } from "@/server/services/course-editions.service";
import type { StudentState } from "@/server/services/teacher-panel.service";
import { STUDENT_STATE_BADGE } from "../labels";
import { resendInvitationsAction } from "../org-actions";
import { ImportStudentsDialog, type ImportMode } from "./import-students";
import {
  Cell,
  chipClass,
  DataTable,
  EmptyRow,
  ListCard,
  PanelGroup,
  PersonCell,
  ProgressMini,
  Row,
} from "./panel-ui";
import { Checkbox } from "./payments-to-confirm";
import { RowMenu } from "./row-menu";

/**
 * Pestaña Grupos de la ficha de curso.
 * - Dueños (organización o docente responsable): «Ediciones de este curso» (D2) y los alumnos con
 *   selección, acciones por lote, importar e invitar (P5, P6).
 * - Docente de grupo: sus grupos y alumnos, solo lectura (P5d).
 * Con `data = null` es su propio skeleton (CLAUDE.md, 1:1).
 */

export const ALL_GROUPS = "todos";

export interface GroupStudent {
  id: string;
  kind: "enrollment" | "invitation";
  name: string;
  dni: string;
  email: string;
  state: StudentState;
  progress: number;
  examScore: number | null;
  lastSeen: string;
}

export interface GroupsTabData {
  courseId: string;
  courseTitle: string;
  slug: string;
  owner: boolean;
  editions: EditionRow[];
  groups: { id: string; label: string }[];
  /** Grupo elegido, «todos» o "" (sin grupos). */
  selectedId: string;
  /** Texto cuando no hay grupos visibles. */
  noGroupsText: string;
  students: GroupStudent[];
}

const FILTERS: { key: string; label: string; states: StudentState[] | null; owner?: true }[] = [
  { key: "todos", label: "Todos", states: null },
  { key: "por-confirmar", label: "Por confirmar", states: ["to_confirm"], owner: true },
  { key: "en-curso", label: "En curso", states: ["in_progress", "invited", "invitation"] },
  { key: "finalizados", label: "Finalizados", states: ["finished"] },
  { key: "desaprobados", label: "Desaprobados", states: ["failed"] },
];

const COLS = {
  check: "w-6",
  student: "flex-1",
  state: "w-[130px]",
  progress: "w-[130px]",
  exam: "w-[90px]",
  seen: "w-[140px]",
  menu: "w-10 justify-end",
};

const EDITION_TONE: Record<EditionState, StatusTone> = {
  running: "info",
  upcoming: "warning",
  draft: "neutral",
  closed: "neutral",
};

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Sin datos: filas típicas de ediciones y de alumnos. */
const TYPICAL_EDITIONS = 2;
const TYPICAL_STUDENTS = 6;

export function CourseGroupsView({
  data,
  owner: ownerHint,
  rowsHint,
  slug,
}: {
  data: GroupsTabData | null;
  /** Skeleton: si quien entra es dueño del curso (lo sabe el marco). */
  owner?: boolean;
  /** Skeleton: ediciones y alumnos de «Todos los grupos» (lo sabe el marco). */
  rowsHint?: { editions: number; students: number } | null;
  slug: string;
}) {
  const sp = useSearchParams();
  const pathname = usePathname();
  const owner = data ? data.owner : !!ownerHint;
  const estado = sp.get("estado");
  const qRaw = sp.get("q") ?? "";
  const q = qRaw.trim().toLowerCase();
  const filters = FILTERS.filter((f) => owner || !f.owner);
  const filter = filters.find((f) => f.key === estado) ?? filters[0]!;
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [importMode, setImportMode] = useState<ImportMode | null>(null);
  const [pending, start] = useTransition();

  const students = data?.students ?? null;
  const inFilter = (s: GroupStudent, f: (typeof FILTERS)[number]) =>
    !f.states || f.states.includes(s.state);
  const matches = (s: GroupStudent) =>
    !q ||
    s.name.toLowerCase().includes(q) ||
    s.dni.toLowerCase().includes(q) ||
    s.email.toLowerCase().includes(q);
  const rows = students?.filter((s) => inFilter(s, filter) && matches(s)) ?? null;
  // Skeleton: los conteos del marco valen para la vista por defecto (todos los grupos, sin filtro).
  const hint = !sp.get("grupo") && !estado && !q ? rowsHint : null;
  const bonesRows = hint ? hint.students : TYPICAL_STUDENTS;
  const picked = rows?.filter((s) => selected.has(s.id)) ?? [];
  const allPicked = !!rows && rows.length > 0 && picked.length === rows.length;

  const base = `/panel/cursos/${slug}/grupos`;
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(over)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    const s = p.toString();
    return s ? `${pathname}?${s}` : pathname;
  };

  function resend(list: GroupStudent[]) {
    if (!data) return;
    start(async () => {
      const r = await resendInvitationsAction(data.courseId, {
        enrollments: list.filter((s) => s.kind === "enrollment").map((s) => s.id),
        invitations: list.filter((s) => s.kind === "invitation").map((s) => s.id),
      });
      if (!r.success) {
        toast.error(r.error);
        return;
      }
      toast.success(r.data.sent === 1 ? "Enviamos 1 correo" : `Enviamos ${r.data.sent} correos`);
    });
  }

  function exportCsv(list: GroupStudent[]) {
    const esc = (v: string) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const lines = [
      "nombre,dni,correo,estado,avance,examen,ultimo_acceso",
      ...list.map((s) =>
        [
          s.name,
          s.dni,
          s.email,
          STUDENT_STATE_BADGE[s.state].label,
          `${s.progress}%`,
          s.examScore != null ? `${s.examScore}/20` : "",
          s.lastSeen,
        ]
          .map(esc)
          .join(","),
      ),
    ];
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alumnos-${slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const groupTitle = data
    ? data.selectedId === ALL_GROUPS || !data.selectedId
      ? "Todos los grupos"
      : (data.groups.find((g) => g.id === data.selectedId)?.label ?? "Alumnos")
    : null;

  return (
    <div className="flex flex-col gap-5">
      {owner && (
        <EditionsGroup editions={data?.editions ?? null} hint={rowsHint?.editions} slug={slug} />
      )}

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filtrar por estado"
          >
            {filters.map((f) => (
              <Link
                key={f.key}
                href={href({ estado: f.key === "todos" ? undefined : f.key })}
                aria-current={f === filter ? "true" : undefined}
                className={chipClass(f === filter)}
              >
                {f === filter && <Check aria-hidden className="size-3" strokeWidth={2.5} />}
                {f.label}
                <span className={f === filter ? "opacity-70" : "text-muted-foreground"}>
                  {students ? (
                    students.filter((s) => inFilter(s, f)).length
                  ) : (
                    <InlineBone w="0.8em" />
                  )}
                </span>
              </Link>
            ))}
          </div>
          <span className="flex-1" />
          {data ? (
            data.groups.length > 0 ? (
              <GroupPicker
                groups={data.groups}
                selectedId={data.selectedId}
                allowAll={data.owner}
              />
            ) : null
          ) : (
            <div className="bg-popover border-input relative flex h-11 w-full min-w-0 items-center rounded-[var(--radius-sm)] border pl-3 pr-9 sm:w-[260px]">
              <TextBone className="flex-1 text-[14px] font-medium" w="70%" />
              <ChevronDown
                aria-hidden
                className="text-muted-foreground pointer-events-none absolute right-3 size-4"
              />
            </div>
          )}
          <form
            action={base}
            className="bg-popover border-input focus-within:ring-ring flex h-11 w-full items-center gap-2 rounded-[var(--radius-sm)] border px-3 focus-within:ring-2 sm:w-[260px]"
          >
            {sp.get("grupo") && <input type="hidden" name="grupo" value={sp.get("grupo")!} />}
            {estado && <input type="hidden" name="estado" value={estado} />}
            <Search aria-hidden className="text-muted-foreground size-[15px] shrink-0" />
            <label htmlFor="grupo-buscar" className="sr-only">
              Buscar alumno
            </label>
            <input
              id="grupo-buscar"
              name="q"
              type="search"
              defaultValue={qRaw}
              placeholder={owner ? "Nombre, DNI o correo" : "Nombre o DNI"}
              className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[14px] outline-none"
            />
          </form>
        </div>

        {data && data.groups.length === 0 && (
          <p className="text-muted-foreground text-[14px]">{data.noGroupsText}</p>
        )}

        <PanelGroup
          title={
            owner && picked.length > 0
              ? `${picked.length} ${picked.length === 1 ? "seleccionado" : "seleccionados"}`
              : (groupTitle ?? <InlineBone w="11em" />)
          }
          aside={
            owner && picked.length > 0 ? undefined : rows ? (
              `${rows.length} ${rows.length === 1 ? "alumno" : "alumnos"}`
            ) : (
              <InlineBone w="4.5em" />
            )
          }
          headerClassName={owner ? "min-h-[56px] py-1.5" : undefined}
          action={
            owner ? (
              picked.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" disabled={pending} onClick={() => resend(picked)}>
                    <RefreshCw aria-hidden className="size-4" />
                    Reenviar invitación
                  </Button>
                  <Button variant="secondary" onClick={() => exportCsv(picked)}>
                    <Download aria-hidden className="size-4" />
                    Exportar
                  </Button>
                  <Button variant="ghost" onClick={() => setSelected(new Set())}>
                    Quitar selección
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" disabled={!data} onClick={() => setImportMode("csv")}>
                    <Upload aria-hidden className="size-4" />
                    Importar CSV
                  </Button>
                  <Button disabled={!data} onClick={() => setImportMode("manual")}>
                    <Plus aria-hidden className="size-4" />
                    Invitar alumnos
                  </Button>
                </div>
              )
            ) : undefined
          }
        >
          <DataTable
            minWidth={owner ? "min-w-[860px]" : "min-w-[780px]"}
            head={
              <>
                {owner && (
                  <Cell head className={COLS.check}>
                    <Checkbox
                      size="md"
                      checked={allPicked}
                      indeterminate={picked.length > 0 && !allPicked}
                      disabled={!rows || rows.length === 0}
                      label="Seleccionar todos"
                      onChange={(v) =>
                        setSelected(v && rows ? new Set(rows.map((s) => s.id)) : new Set())
                      }
                    />
                  </Cell>
                )}
                <Cell head className={COLS.student}>
                  Alumno
                </Cell>
                <Cell head className={COLS.state}>
                  Estado
                </Cell>
                <Cell head className={COLS.progress}>
                  Avance
                </Cell>
                <Cell head className={COLS.exam}>
                  Examen
                </Cell>
                <Cell head className={COLS.seen}>
                  Último acceso
                </Cell>
                {owner && <Cell head className={COLS.menu} />}
              </>
            }
          >
            {rows === null && bonesRows === 0 ? (
              <EmptyRow>
                {owner
                  ? "Aún no hay alumnos. Invítalos o importa un CSV."
                  : "Aún no hay alumnos con pago confirmado en este grupo."}
              </EmptyRow>
            ) : rows === null ? (
              range(bonesRows).map((i) => (
                <Row key={i}>
                  {owner && (
                    <Cell className={COLS.check}>
                      <Bone className="size-6 rounded-[7px]" />
                    </Cell>
                  )}
                  <Cell className={COLS.student}>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                      <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
                      <TextBone className="font-mono text-[12px]" w="7em" />
                    </div>
                  </Cell>
                  <Cell className={COLS.state}>
                    <BadgeBone w="w-[80px]" />
                  </Cell>
                  <Cell className={COLS.progress}>
                    <div className="flex items-center gap-2">
                      <TextBone className="w-9 text-[12px] tracking-[0.01em]" w="70%" />
                      <Bone className="h-1 w-16 rounded-full" />
                    </div>
                  </Cell>
                  <Cell className={cn(COLS.exam, "font-mono text-[13px]")}>
                    <TextBone w="2.8em" />
                  </Cell>
                  <Cell className={cn(COLS.seen, "text-[14px]")}>
                    <TextBone w="6em" />
                  </Cell>
                  {owner && (
                    <Cell className={COLS.menu}>
                      <Bone className="size-10 rounded-[var(--radius-sm)]" />
                    </Cell>
                  )}
                </Row>
              ))
            ) : rows.length === 0 ? (
              <EmptyRow>
                {students && students.length === 0
                  ? owner
                    ? "Aún no hay alumnos. Invítalos o importa un CSV."
                    : "Aún no hay alumnos con pago confirmado en este grupo."
                  : "Nadie coincide con el filtro."}
              </EmptyRow>
            ) : (
              rows.map((s) => {
                const on = selected.has(s.id);
                return (
                  <Row key={s.id} className={cn(on && "bg-muted/70")}>
                    {owner && (
                      <Cell className={COLS.check}>
                        <Checkbox
                          checked={on}
                          label={`Seleccionar a ${s.name}`}
                          onChange={(v) =>
                            setSelected((cur) => {
                              const next = new Set(cur);
                              if (v) next.add(s.id);
                              else next.delete(s.id);
                              return next;
                            })
                          }
                        />
                      </Cell>
                    )}
                    <Cell className={COLS.student}>
                      <PersonCell name={s.name} sub={s.dni} />
                    </Cell>
                    <Cell className={COLS.state}>
                      <StatusBadge {...STUDENT_STATE_BADGE[s.state]} />
                    </Cell>
                    <Cell className={COLS.progress}>
                      <ProgressMini value={s.progress} />
                    </Cell>
                    <Cell className={cn(COLS.exam, "text-foreground font-mono text-[13px]")}>
                      {s.examScore != null ? `${s.examScore}/20` : "—"}
                    </Cell>
                    <Cell className={cn(COLS.seen, "text-foreground text-[14px]")}>
                      {s.lastSeen}
                    </Cell>
                    {owner && (
                      <Cell className={COLS.menu}>
                        <RowMenu
                          label={`Acciones de ${s.name}`}
                          items={[
                            {
                              label:
                                s.kind === "invitation" ? "Reenviar invitación" : "Reenviar acceso",
                              disabled: s.state === "to_confirm",
                              onSelect: () => resend([s]),
                            },
                            ...(s.state === "to_confirm"
                              ? [{ label: "Revisar pago", href: "/panel/pagos" }]
                              : []),
                          ]}
                        />
                      </Cell>
                    )}
                  </Row>
                );
              })
            )}
          </DataTable>
        </PanelGroup>
        {!owner && (
          <p className="text-muted-foreground px-2 text-[12px] leading-[1.4] tracking-[0.01em]">
            Ves a un alumno cuando la organización confirma su pago.
          </p>
        )}
      </div>

      {data && owner && (
        <ImportStudentsDialog
          key={importMode ?? "cerrado"}
          mode={importMode}
          onClose={() => setImportMode(null)}
          courseId={data.courseId}
          courseTitle={data.courseTitle}
          groups={data.groups}
          defaultGroupId={
            data.selectedId && data.selectedId !== ALL_GROUPS ? data.selectedId : null
          }
        />
      )}
    </div>
  );
}

/* ------------------------------ D2 · Ediciones ------------------------------ */

function EditionsGroup({
  editions,
  hint,
  slug,
}: {
  editions: EditionRow[] | null;
  /** Skeleton: ediciones del curso (lo sabe el marco). */
  hint?: number;
  slug: string;
}) {
  const base = `/panel/cursos/${slug}/grupos`;
  return (
    <PanelGroup
      title="Ediciones de este curso"
      headerClassName="min-h-[48px] py-1.5"
      action={
        <Link href={`${base}/nueva`} className={buttonVariants({ variant: "ghost" })}>
          <Plus aria-hidden className="size-4" />
          Nueva edición
        </Link>
      }
    >
      <ListCard className="divide-border divide-y">
        {editions === null && hint !== 0 ? (
          range(hint ?? TYPICAL_EDITIONS).map((i) => (
            <div key={i} className="flex min-h-[61px] items-center gap-4 px-4 py-2.5">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                <TextBone className="text-[14px] font-medium" w={widthAt(i, 2)} />
                <TextBone className="text-[12px] tracking-[0.01em]" w="45%" />
              </span>
              <TextBone className="hidden font-mono text-[12px] sm:block" w="8em" />
              <BadgeBone w="w-[120px]" />
              <ChevronRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
            </div>
          ))
        ) : !editions || editions.length === 0 ? (
          <EmptyRow>
            Aún no hay ediciones. Crea la primera con sus fechas, cupos y clases en vivo para abrir
            la matrícula.
          </EmptyRow>
        ) : (
          editions.map((e) => (
            <Link
              key={e.id}
              href={`${base}/${e.id}`}
              className="hover:bg-muted/60 flex min-h-[61px] items-center gap-4 px-4 py-2.5 transition-colors"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                <span className="text-foreground truncate text-[14px] font-medium">{e.name}</span>
                <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
                  {e.meta}
                </span>
              </span>
              <span className="text-muted-foreground hidden shrink-0 font-mono text-[12px] sm:block">
                {e.count}
              </span>
              <StatusBadge label={e.stateLabel} tone={EDITION_TONE[e.state]} />
              <ChevronRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
            </Link>
          ))
        )}
      </ListCard>
    </PanelGroup>
  );
}

function GroupPicker({
  groups,
  selectedId,
  allowAll,
}: {
  groups: { id: string; label: string }[];
  selectedId: string;
  allowAll: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <div className="bg-popover border-input focus-within:ring-ring relative flex h-11 w-full min-w-0 items-center rounded-[var(--radius-sm)] border focus-within:ring-2 sm:w-[260px]">
      <label htmlFor="grupo-select" className="sr-only">
        Grupo
      </label>
      <select
        id="grupo-select"
        value={selectedId}
        onChange={(e) => {
          const p = new URLSearchParams(params.toString());
          p.set("grupo", e.target.value);
          router.push(`${pathname}?${p.toString()}`);
        }}
        className="text-foreground h-full w-full min-w-0 cursor-pointer appearance-none truncate bg-transparent pl-3 pr-9 text-[14px] font-medium outline-none"
      >
        {allowAll && <option value={ALL_GROUPS}>Todos los grupos</option>}
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute right-3 size-4"
      />
    </div>
  );
}
