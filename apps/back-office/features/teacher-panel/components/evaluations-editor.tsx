"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, CircleHelp, Plus, Upload } from "lucide-react";
import { StatusBadge } from "@/components/avala/status-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { EvaluationsData } from "@/server/services/teacher-panel.service";
import {
  addQuizAction,
  addTaskAction,
  deleteAssessmentAction,
  saveExamSettingsAction,
  setCertificateRuleAction,
  toggleTaskRequiredAction,
  type ActionResult,
} from "../actions";
import { ListCard, PanelGroup } from "./panel-ui";
import { RowMenu } from "./row-menu";

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult>, ok?: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (!res.success) return void toast.error(res.error);
      if (ok) toast.success(ok);
      after?.();
      router.refresh();
    });
  return { pending, run };
}

const inputBox =
  "bg-popover border-input focus-within:ring-ring flex h-9 w-[120px] shrink-0 items-center gap-2 rounded-[var(--radius-sm)] border px-3 focus-within:ring-2";
const inputField =
  "text-foreground min-w-0 flex-1 bg-transparent font-mono text-[14px] font-medium outline-none disabled:opacity-60";

/** Pill de tipo (Figma «Pill de tipo»): contorno neutro, icono + texto. */
function TypePill({ kind }: { kind: "QUIZ" | "TASK" }) {
  const Icon = kind === "QUIZ" ? CircleHelp : Upload;
  return (
    <span className="bg-popover border-border text-muted-foreground inline-flex h-6 shrink-0 items-center gap-[5px] rounded-full border px-2 text-[12px] tracking-[0.01em]">
      <Icon aria-hidden className="size-3" />
      {kind === "QUIZ" ? "Quiz" : "Tarea"}
    </span>
  );
}

function SettingRow({
  id,
  label,
  hint,
  suffix,
  value,
  onChange,
  disabled,
  last,
}: {
  id: string;
  label: string;
  hint?: string;
  suffix?: string;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  last?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-4 px-4 py-3", !last && "border-border border-b")}>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <label htmlFor={id} className="text-foreground text-[14px] font-medium leading-[1.3]">
          {label}
        </label>
        {hint && (
          <span className="text-muted-foreground text-[12px] leading-[1.4] tracking-[0.01em]">
            {hint}
          </span>
        )}
      </div>
      <div className={inputBox}>
        <input
          id={id}
          inputMode="numeric"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ""))}
          className={inputField}
        />
        {suffix && (
          <span className="text-muted-foreground shrink-0 text-[12px] tracking-[0.01em]">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

const num = (s: string) => (s.trim() === "" ? null : Number(s));
const str = (n: number | null | undefined) => (n == null ? "" : String(n));

/** P4 · Evaluaciones: examen final, quizzes por bloque, tareas y regla del certificado. */
export function EvaluationsEditor({
  courseId,
  data,
  rule,
  canEdit,
  canEditRule,
}: {
  courseId: string;
  data: EvaluationsData;
  rule: { lessons: boolean; quizzes: boolean; tasks: boolean; exam: boolean };
  canEdit: boolean;
  canEditRule: boolean;
}) {
  const { pending, run } = useAction();
  const exam = data.exam;
  const [form, setForm] = useState({
    passingScore: str(exam?.passingScore ?? 14),
    maxAttempts: str(exam?.maxAttempts ?? 3),
    timeLimitMin: str(exam?.timeLimitMin ?? 30),
    cooldownHours: str(exam?.cooldownHours ?? 24),
    questionsPerAttempt: str(exam?.questionsPerAttempt ?? 20),
  });
  const initial = {
    passingScore: str(exam?.passingScore ?? 14),
    maxAttempts: str(exam?.maxAttempts ?? 3),
    timeLimitMin: str(exam?.timeLimitMin ?? 30),
    cooldownHours: str(exam?.cooldownHours ?? 24),
    questionsPerAttempt: str(exam?.questionsPerAttempt ?? 20),
  };
  const dirty = !exam || JSON.stringify(form) !== JSON.stringify(initial);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const [adding, setAdding] = useState<null | "QUIZ" | "TASK">(null);
  const [cert, setCert] = useState(rule);
  const passing = exam?.passingScore ?? 14;

  const ruleItems: { key: keyof typeof rule; label: string }[] = [
    { key: "lessons", label: "100 % de lecciones vistas" },
    { key: "quizzes", label: "Quizzes de módulo aprobados" },
    { key: "tasks", label: "Tareas obligatorias aprobadas" },
    { key: "exam", label: `Examen final con ${passing} o más` },
  ];

  return (
    <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {/* Examen final */}
        <PanelGroup
          title="Examen final"
          action={
            <>
              <StatusBadge
                label={exam ? "Sin banco de preguntas" : "Sin configurar"}
                tone="warning"
              />
              {canEdit && (
                <Button
                  variant="secondary"
                  disabled={!dirty || pending}
                  onClick={() =>
                    run(
                      () =>
                        saveExamSettingsAction(courseId, {
                          passingScore: Number(form.passingScore || 0),
                          maxAttempts: num(form.maxAttempts),
                          timeLimitMin: num(form.timeLimitMin),
                          cooldownHours: num(form.cooldownHours),
                          questionsPerAttempt: num(form.questionsPerAttempt),
                        }),
                      exam ? "Examen actualizado" : "Examen creado",
                    )
                  }
                >
                  {exam ? "Guardar cambios" : "Crear examen"}
                </Button>
              )}
            </>
          }
        >
          <ListCard>
            <SettingRow
              id="ex-nota"
              label="Nota mínima"
              hint="Escala vigesimal; se muestra al alumno antes de empezar."
              suffix="/ 20"
              value={form.passingScore}
              onChange={set("passingScore")}
              disabled={!canEdit}
            />
            <SettingRow
              id="ex-intentos"
              label="Intentos"
              hint="El docente puede habilitar uno más, con motivo."
              value={form.maxAttempts}
              onChange={set("maxAttempts")}
              disabled={!canEdit}
            />
            <SettingRow
              id="ex-tiempo"
              label="Tiempo"
              suffix="min"
              value={form.timeLimitMin}
              onChange={set("timeLimitMin")}
              disabled={!canEdit}
            />
            <SettingRow
              id="ex-espera"
              label="Espera entre intentos"
              hint="Para que el alumno repase antes de volver a intentar."
              suffix="h"
              value={form.cooldownHours}
              onChange={set("cooldownHours")}
              disabled={!canEdit}
            />
            <SettingRow
              id="ex-preguntas"
              label="Preguntas por intento"
              hint="Se eligen al azar del banco del curso."
              value={form.questionsPerAttempt}
              onChange={set("questionsPerAttempt")}
              disabled={!canEdit}
              last
            />
          </ListCard>
        </PanelGroup>

        {/* Quizzes */}
        <PanelGroup
          title="Quizzes por módulo"
          action={
            canEdit ? (
              <Button variant="ghost" onClick={() => setAdding("QUIZ")}>
                <Plus aria-hidden className="size-5" /> Quiz
              </Button>
            ) : null
          }
        >
          <ListCard className="divide-border divide-y">
            {data.quizzes.length === 0 && adding !== "QUIZ" && (
              <p className="text-muted-foreground px-4 py-6 text-center text-[14px]">
                Sin quizzes todavía.
              </p>
            )}
            {data.quizzes.map((q) => (
              <div key={q.id} className="flex h-14 items-center gap-3 px-4">
                <TypePill kind="QUIZ" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                  <span className="text-foreground truncate text-[14px] font-medium">
                    {q.title}
                  </span>
                  <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
                    {q.blockTitle ? `${q.blockTitle} · ` : ""}nota mínima {q.passingScore}
                  </span>
                </div>
                <StatusBadge label="Sin preguntas" tone="neutral" />
                {canEdit && (
                  <RowMenu
                    label={`Acciones de ${q.title}`}
                    items={[
                      {
                        label: "Eliminar",
                        danger: true,
                        onSelect: () =>
                          confirm(`¿Eliminar «${q.title}»?`) &&
                          run(() => deleteAssessmentAction(q.id), "Quiz eliminado"),
                      },
                    ]}
                  />
                )}
              </div>
            ))}
            {adding === "QUIZ" && (
              <NewAssessment
                kind="QUIZ"
                blocks={data.blocks}
                pending={pending}
                onCancel={() => setAdding(null)}
                onSubmit={(v) =>
                  run(
                    () => addQuizAction(courseId, { title: v.title, moduleId: v.moduleId }),
                    "Quiz agregado",
                    () => setAdding(null),
                  )
                }
              />
            )}
          </ListCard>
        </PanelGroup>

        {/* Tareas */}
        <PanelGroup
          title="Tareas"
          action={
            canEdit ? (
              <Button variant="ghost" onClick={() => setAdding("TASK")}>
                <Plus aria-hidden className="size-5" /> Tarea
              </Button>
            ) : null
          }
        >
          <ListCard className="divide-border divide-y">
            {data.tasks.length === 0 && adding !== "TASK" && (
              <p className="text-muted-foreground px-4 py-6 text-center text-[14px]">
                Sin tareas todavía.
              </p>
            )}
            {data.tasks.map((t) => (
              <div key={t.id} className="flex min-h-[60px] items-center gap-3 px-4 py-2">
                <TypePill kind="TASK" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                  <span className="text-foreground truncate text-[14px] font-medium">
                    {t.title}
                  </span>
                  <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
                    Archivo o enlace · se califica sobre 20
                    {t.dueDays ? ` · plazo de ${t.dueDays} días` : ""}
                  </span>
                </div>
                {t.required && <StatusBadge label="Obligatoria" tone="warning" />}
                <StatusBadge label="Calificación manual" tone="neutral" />
                {canEdit && (
                  <RowMenu
                    label={`Acciones de ${t.title}`}
                    items={[
                      {
                        label: t.required ? "Marcar como opcional" : "Marcar como obligatoria",
                        onSelect: () => run(() => toggleTaskRequiredAction(t.id)),
                      },
                      {
                        label: "Eliminar",
                        danger: true,
                        onSelect: () =>
                          confirm(`¿Eliminar «${t.title}»?`) &&
                          run(() => deleteAssessmentAction(t.id), "Tarea eliminada"),
                      },
                    ]}
                  />
                )}
              </div>
            ))}
            {adding === "TASK" && (
              <NewAssessment
                kind="TASK"
                blocks={data.blocks}
                pending={pending}
                onCancel={() => setAdding(null)}
                onSubmit={(v) =>
                  run(
                    () =>
                      addTaskAction(courseId, {
                        title: v.title,
                        moduleId: v.moduleId,
                        dueDays: v.dueDays,
                        description: v.description,
                      }),
                    "Tarea agregada",
                    () => setAdding(null),
                  )
                }
              />
            )}
          </ListCard>
        </PanelGroup>
      </div>

      {/* Regla del certificado */}
      <div className="flex flex-col gap-4 xl:w-[320px] xl:shrink-0">
        <PanelGroup title="Regla del certificado">
          <ListCard className="divide-border divide-y">
            {ruleItems.map((item) => {
              const checked = cert[item.key];
              return (
                <label
                  key={item.key}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3",
                    canEditRule ? "cursor-pointer" : "cursor-default",
                  )}
                >
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={checked}
                    disabled={!canEditRule || pending}
                    onChange={() => {
                      const next = { ...cert, [item.key]: !checked };
                      setCert(next);
                      run(() => setCertificateRuleAction(courseId, next), "Regla actualizada");
                    }}
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "peer-focus-visible:ring-ring flex size-5 shrink-0 items-center justify-center rounded-[var(--radius-xs)] border peer-focus-visible:ring-2",
                      checked
                        ? "bg-primary border-primary text-primary-foreground"
                        : "border-input bg-popover",
                      !canEditRule && "opacity-80",
                    )}
                  >
                    {checked && <Check className="size-4" strokeWidth={2.5} />}
                  </span>
                  <span className="text-foreground min-w-0 flex-1 text-[14px] leading-[1.45]">
                    {item.label}
                  </span>
                </label>
              );
            })}
          </ListCard>
        </PanelGroup>
        <p className="text-muted-foreground px-2 text-[12px] leading-[1.4] tracking-[0.01em]">
          Cuando se cumplen todas, el certificado se emite solo y el alumno recibe un correo. Si
          desmarcas una, deja de exigirse para este curso.
          {!canEditRule && " Solo la organización puede cambiar esta regla."}
        </p>
      </div>
    </div>
  );
}

function NewAssessment({
  kind,
  blocks,
  pending,
  onCancel,
  onSubmit,
}: {
  kind: "QUIZ" | "TASK";
  blocks: { id: string; title: string }[];
  pending: boolean;
  onCancel: () => void;
  onSubmit: (v: {
    title: string;
    moduleId: string | null;
    dueDays: number | null;
    description?: string;
  }) => void;
}) {
  const field =
    "bg-popover border-input text-foreground focus-visible:ring-ring h-9 rounded-[8px] border px-2.5 text-[14px] outline-none focus-visible:ring-2";
  return (
    <form
      className="bg-card flex flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const title = String(f.get("title") ?? "").trim();
        if (!title) return;
        const due = String(f.get("dueDays") ?? "").trim();
        onSubmit({
          title,
          moduleId: String(f.get("moduleId") ?? "") || null,
          dueDays: due ? Number(due) : null,
          description: String(f.get("description") ?? "").trim() || undefined,
        });
      }}
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={`nuevo-${kind}`}>
          Título
        </label>
        <input
          id={`nuevo-${kind}`}
          name="title"
          autoFocus
          placeholder={kind === "QUIZ" ? "Quiz del módulo 1" : "Simulacro grabado en video"}
          className={cn(field, "min-w-0 flex-1")}
        />
        <label className="sr-only" htmlFor={`bloque-${kind}`}>
          Bloque
        </label>
        <select id={`bloque-${kind}`} name="moduleId" className={cn(field, "sm:w-[200px]")}>
          <option value="">Todo el curso</option>
          {blocks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>
        {kind === "TASK" && (
          <>
            <label className="sr-only" htmlFor="tarea-plazo">
              Plazo en días
            </label>
            <input
              id="tarea-plazo"
              name="dueDays"
              inputMode="numeric"
              placeholder="Plazo (días)"
              className={cn(field, "sm:w-[120px]")}
            />
          </>
        )}
      </div>
      {kind === "TASK" && (
        <>
          <label className="sr-only" htmlFor="tarea-consigna">
            Consigna
          </label>
          <textarea
            id="tarea-consigna"
            name="description"
            rows={3}
            placeholder="Consigna: qué debe entregar el alumno."
            className={cn(field, "h-auto py-2")}
          />
        </>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {kind === "QUIZ" ? "Agregar quiz" : "Agregar tarea"}
        </Button>
      </div>
    </form>
  );
}
