import Link from "next/link";
import { Check, Search } from "lucide-react";
import { StatusBadge } from "@/components/avala/status-badge";
import { requirePanelAccess, requirePanelCourse } from "@/features/teacher-panel/access";
import { GroupSelect } from "@/features/teacher-panel/components/group-select";
import {
  Cell,
  chipClass,
  DataTable,
  EmptyRow,
  PanelGroup,
  PersonCell,
  ProgressMini,
  Row,
} from "@/features/teacher-panel/components/panel-ui";
import { STUDENT_STATE_BADGE } from "@/features/teacher-panel/labels";
import { lastSeen } from "@/lib/panel-format";
import { getGroupStudents, type StudentState } from "@/server/services/teacher-panel.service";

const FILTERS: { key: string; label: string; states: StudentState[] | null }[] = [
  { key: "todos", label: "Todos", states: null },
  { key: "en-curso", label: "En curso", states: ["in_progress", "invited"] },
  { key: "finalizados", label: "Finalizados", states: ["finished"] },
  { key: "desaprobados", label: "Desaprobados", states: ["failed"] },
];

/** P5d · Alumnos del curso por grupo. */
export default async function GruposPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ grupo?: string; estado?: string; q?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { access } = await requirePanelAccess();
  const course = await requirePanelCourse(slug);
  const data = await getGroupStudents(access, course, sp.grupo ?? null);
  const now = new Date();

  const filter = FILTERS.find((f) => f.key === sp.estado) ?? FILTERS[0];
  const q = (sp.q ?? "").trim().toLowerCase();
  const matches = (s: (typeof data.students)[number]) =>
    !q || s.name.toLowerCase().includes(q) || s.dni.toLowerCase().includes(q);
  const count = (f: (typeof FILTERS)[number]) =>
    data.students.filter((s) => !f.states || f.states.includes(s.state)).length;
  const rows = data.students.filter(
    (s) => (!filter.states || filter.states.includes(s.state)) && matches(s),
  );

  const base = `/docente/cursos/${course.slug}/grupos`;
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { grupo: data.selected?.id, estado: sp.estado, q: sp.q, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `${base}?${s}` : base;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {data.groups.length > 0 ? (
          <GroupSelect groups={data.groups} selectedId={data.selected?.id ?? ""} />
        ) : (
          <span className="text-muted-foreground text-[14px]">
            {course._count.groups > 0
              ? "No tienes grupos asignados en este curso."
              : "Este curso aún no tiene grupos. La organización los crea con sus fechas."}
          </span>
        )}
        <span className="flex-1" />
        <form
          action={base}
          className="bg-muted flex h-9 w-full items-center gap-2 rounded-[var(--radius-sm)] px-3 sm:w-[240px]"
        >
          {data.selected && <input type="hidden" name="grupo" value={data.selected.id} />}
          {sp.estado && <input type="hidden" name="estado" value={sp.estado} />}
          <Search aria-hidden className="text-muted-foreground size-[15px] shrink-0" />
          <label htmlFor="grupo-buscar" className="sr-only">
            Buscar alumno o DNI
          </label>
          <input
            id="grupo-buscar"
            name="q"
            type="search"
            defaultValue={sp.q}
            placeholder="Buscar alumno o DNI"
            className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[14px] outline-none"
          />
        </form>
      </div>

      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filtrar por estado"
      >
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={href({ estado: f.key === "todos" ? undefined : f.key })}
            aria-current={f === filter ? "true" : undefined}
            className={chipClass(f === filter)}
          >
            {f === filter && <Check aria-hidden className="size-3" strokeWidth={2.5} />}
            {f.label}
            <span className={f === filter ? "opacity-70" : "text-muted-foreground"}>
              {count(f)}
            </span>
          </Link>
        ))}
      </div>

      <PanelGroup
        title={data.selected?.label ?? "Alumnos"}
        aside={`${rows.length} ${rows.length === 1 ? "alumno" : "alumnos"}`}
      >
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
          {rows.length === 0 ? (
            <EmptyRow>
              {data.students.length === 0
                ? "Aún no hay alumnos con pago confirmado en este grupo."
                : "Nadie coincide con el filtro."}
            </EmptyRow>
          ) : (
            rows.map((s) => (
              <Row key={s.enrollmentId}>
                <Cell className="flex-1">
                  <PersonCell name={s.name} sub={s.dni} />
                </Cell>
                <Cell className="w-[130px]">
                  <StatusBadge {...STUDENT_STATE_BADGE[s.state]} />
                </Cell>
                <Cell className="w-[130px]">
                  <ProgressMini value={s.progress} />
                </Cell>
                <Cell className="text-foreground w-[90px] font-mono text-[13px]">
                  {s.grade != null ? `${s.grade}/20` : "—"}
                </Cell>
                <Cell className="text-muted-foreground w-[150px] text-[14px]">
                  {lastSeen(s.lastAccessAt, now)}
                </Cell>
              </Row>
            ))
          )}
        </DataTable>
      </PanelGroup>
      <p className="text-muted-foreground px-2 text-[12px] leading-[1.4] tracking-[0.01em]">
        Ves a un alumno cuando la organización confirma su pago.
      </p>
    </div>
  );
}
