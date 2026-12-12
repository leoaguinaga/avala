"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TextBone } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { CourseInfoData } from "@/server/services/course-admin.service";
import { updateCourseInfoAction } from "../org-actions";
import { Field, INPUT } from "./dialog-parts";
import { ListCard, PanelGroup } from "./panel-ui";
import { Readiness, ReadinessBones } from "./readiness";

/**
 * P3i · Información del curso para la organización (Figma 07): datos, docente, precio y matrícula,
 * enlace público y «Para publicar». Con `data = null` es su propio skeleton (CLAUDE.md, 1:1).
 */

const LEVELS = ["Básico", "Intermedio", "Avanzado"];
const SUMMARY_MAX = 600;

/** Caja de campo con hueso: mismo alto que el input (44 px). */
function InputBone({ w = "60%" }: { w?: string }) {
  return (
    <div className={cn(INPUT, "flex items-center")}>
      <TextBone className="text-[15px]" w={w} />
    </div>
  );
}

function FormCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <ListCard className={cn("flex flex-col gap-6 p-4", className)}>{children}</ListCard>;
}

export function CourseInfoForm({ data }: { data: CourseInfoData | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [form, setForm] = useState(() =>
    data
      ? {
          title: data.title,
          summary: data.summary,
          hours: String(data.hours),
          level: data.level,
          pricePen: data.pricePen != null ? data.pricePen.toFixed(2) : "",
          defaultSeats: data.defaultSeats != null ? String(data.defaultSeats) : "",
          instructorId: data.instructorId,
          slug: data.slug,
        }
      : null,
  );
  const set = (k: keyof NonNullable<typeof form>) => (v: string) =>
    setForm((f) => (f ? { ...f, [k]: v } : f));
  const dirty =
    !!data &&
    !!form &&
    (form.title !== data.title ||
      form.summary !== data.summary ||
      form.hours !== String(data.hours) ||
      form.level !== data.level ||
      form.pricePen !== (data.pricePen != null ? data.pricePen.toFixed(2) : "") ||
      form.defaultSeats !== (data.defaultSeats != null ? String(data.defaultSeats) : "") ||
      form.instructorId !== data.instructorId ||
      form.slug !== data.slug);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !form) return;
    start(async () => {
      const r = await updateCourseInfoAction(data.courseId, {
        ...form,
        pricePen: form.pricePen.trim() === "" ? null : form.pricePen.replace(",", "."),
        defaultSeats: form.defaultSeats.trim() === "" ? null : form.defaultSeats,
      });
      if (!r.success) {
        toast.error(r.error);
        return;
      }
      toast.success("Guardaste la información del curso");
      const slug = r.data?.slug ?? data.slug;
      if (slug !== data.slug) router.replace(`/panel/cursos/${slug}/informacion`);
      else router.refresh();
    });
  }

  const field = (
    id: string,
    label: string,
    control: React.ReactNode,
    bone: React.ReactNode,
    hint?: string,
    className?: string,
  ) => (
    <Field label={label} htmlFor={id} hint={hint} className={className}>
      {form ? control : bone}
    </Field>
  );

  return (
    <form onSubmit={save} className="flex flex-col gap-5 xl:flex-row xl:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <PanelGroup title="Datos del curso">
          <FormCard>
            {field(
              "c-title",
              "Nombre del curso",
              <input
                id="c-title"
                className={INPUT}
                value={form?.title ?? ""}
                onChange={(e) => set("title")(e.target.value)}
                maxLength={120}
                required
              />,
              <InputBone w="40%" />,
            )}
            {field(
              "c-summary",
              "Descripción corta",
              <textarea
                id="c-summary"
                rows={2}
                className={cn(INPUT, "h-auto min-h-11 resize-y py-2.5 leading-[1.45]")}
                value={form?.summary ?? ""}
                onChange={(e) => set("summary")(e.target.value)}
                maxLength={SUMMARY_MAX}
              />,
              <div className={cn(INPUT, "h-auto min-h-11 py-2.5 leading-[1.45]")}>
                <TextBone className="text-[15px]" w="85%" />
                <TextBone className="text-[15px]" w="35%" />
              </div>,
              "Aparece en la página pública del curso.",
            )}
            <div className="grid gap-6 sm:grid-cols-2">
              {field(
                "c-hours",
                "Duración (horas)",
                <input
                  id="c-hours"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  className={INPUT}
                  value={form?.hours ?? ""}
                  onChange={(e) => set("hours")(e.target.value)}
                />,
                <InputBone w="3em" />,
              )}
              {field(
                "c-level",
                "Nivel",
                <select
                  id="c-level"
                  className={INPUT}
                  value={form?.level ?? ""}
                  onChange={(e) => set("level")(e.target.value)}
                >
                  {LEVELS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>,
                <InputBone w="5em" />,
              )}
            </div>
          </FormCard>
        </PanelGroup>

        <PanelGroup title="Docente asignado">
          <FormCard>
            {field(
              "c-teacher",
              "Docente",
              <select
                id="c-teacher"
                className={INPUT}
                value={form?.instructorId ?? ""}
                onChange={(e) => set("instructorId")(e.target.value)}
              >
                {data?.team.map((t) => (
                  <option key={t.userId} value={t.userId}>
                    {t.name}
                  </option>
                ))}
              </select>,
              <InputBone w="9em" />,
              "Lo asigna la organización. El docente solo ve y edita los cursos que tiene asignados.",
            )}
          </FormCard>
        </PanelGroup>

        <PanelGroup title="Precio y matrícula">
          <FormCard>
            <div className="grid gap-6 sm:grid-cols-2">
              {field(
                "c-price",
                "Precio (S/)",
                <input
                  id="c-price"
                  inputMode="decimal"
                  placeholder="Sin precio"
                  className={INPUT}
                  value={form?.pricePen ?? ""}
                  onChange={(e) => set("pricePen")(e.target.value)}
                />,
                <InputBone w="4em" />,
              )}
              {field(
                "c-methods",
                "Medios de pago",
                <input
                  id="c-methods"
                  readOnly
                  className={cn(INPUT, "text-muted-foreground")}
                  value={methodsText(data?.paymentMethods ?? [])}
                />,
                <InputBone w="12em" />,
                "Se toman de Configuración › Pagos.",
              )}
              {field(
                "c-enroll",
                "Matrícula",
                <input
                  id="c-enroll"
                  readOnly
                  className={cn(INPUT, "text-muted-foreground")}
                  value={data?.enrollmentText ?? ""}
                />,
                <InputBone w="11em" />,
                "Se abre y se cierra con cada grupo (pestaña Grupos).",
              )}
              {field(
                "c-seats",
                "Vacantes por grupo",
                <input
                  id="c-seats"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  placeholder="Sin límite"
                  className={INPUT}
                  value={form?.defaultSeats ?? ""}
                  onChange={(e) => set("defaultSeats")(e.target.value)}
                />,
                <InputBone w="2em" />,
                "Valor inicial al crear un grupo.",
              )}
            </div>
          </FormCard>
        </PanelGroup>

        <PanelGroup title="Página pública">
          <FormCard>
            {field(
              "c-slug",
              "Enlace del curso",
              <div className={cn(INPUT, "flex items-center gap-0 px-0 focus-within:ring-2")}>
                <span className="text-muted-foreground shrink-0 truncate pl-3 text-[15px]">
                  {data?.publicHost}
                </span>
                <input
                  id="c-slug"
                  className="h-full min-w-0 flex-1 bg-transparent pr-3 text-[15px] outline-none"
                  value={form?.slug ?? ""}
                  onChange={(e) => set("slug")(e.target.value)}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  required
                />
              </div>,
              <InputBone w="55%" />,
              "Se publica cuando el curso pasa la lista «Para publicar».",
            )}
          </FormCard>
        </PanelGroup>

        <div className="flex items-center justify-end gap-3">
          {data && dirty && (
            <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
              Tienes cambios sin guardar
            </span>
          )}
          {data ? (
            <Button type="submit" disabled={!dirty || pending}>
              {pending ? "Guardando…" : "Guardar cambios"}
            </Button>
          ) : (
            <Button type="button" disabled>
              Guardar cambios
            </Button>
          )}
        </div>
      </div>

      {data ? (
        <Readiness items={data.readiness} note={null} className="xl:w-[296px]" />
      ) : (
        <ReadinessBones note={null} className="xl:w-[296px]" />
      )}
    </form>
  );
}

function methodsText(m: string[]) {
  if (m.length === 0) return "Sin medios configurados";
  if (m.length === 1) return m[0]!;
  return `${m.slice(0, -1).join(", ")} y ${m[m.length - 1]!.toLowerCase()}`;
}
