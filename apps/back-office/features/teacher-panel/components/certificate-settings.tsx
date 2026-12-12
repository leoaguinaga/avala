"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/avala/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { BadgeBone, Bone, InlineBone, TextBone, widthAt } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { CertificateSettingsData } from "@/server/services/course-admin.service";
import { updateCertificateSettingsAction } from "../org-actions";
import { Field, INPUT } from "./dialog-parts";
import { ListCard, PanelGroup } from "./panel-ui";
import { Checkbox } from "./payments-to-confirm";
import { Readiness, ReadinessBones } from "./readiness";

/**
 * P3c · Certificado del curso (Figma 07, solo la organización): condiciones, firmantes, vigencia y
 * emisión, con la vista previa y «Para publicar». Con `data = null` es su propio skeleton.
 */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const VALIDITY = [
  { value: "12", label: "1 año desde la emisión" },
  { value: "24", label: "2 años desde la emisión" },
  { value: "36", label: "3 años desde la emisión" },
  { value: "", label: "Sin vencimiento" },
];
const SETTINGS_HREF = "/panel/configuracion?seccion=certificados";
/** Sin datos: filas típicas de tareas/quizzes y de firmantes. */
const TYPICAL_ITEMS = 3;

function FormCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <ListCard className={cn("flex flex-col gap-6 p-4", className)}>{children}</ListCard>;
}

function SelectBone({ w }: { w: string }) {
  return (
    <div className={cn(INPUT, "flex items-center")}>
      <TextBone className="text-[15px]" w={w} />
    </div>
  );
}

export function CertificateSettings({
  data,
  signersHint,
  itemsHint,
  orgHint,
  previewName,
  courseTitle,
}: {
  data: CertificateSettingsData | null;
  /** Skeleton: firmantes registrados (lo sabe el marco). */
  signersHint?: number;
  /** Skeleton: tareas y quizzes del curso (lo sabe el marco). */
  itemsHint?: number;
  /** Skeleton: nombre y color de la organización (lo sabe el marco). */
  orgHint?: { name: string; accentColor: string } | null;
  /** Nombre de ejemplo en la vista previa. */
  previewName: React.ReactNode;
  courseTitle: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [state, setState] = useState(() =>
    data
      ? {
          minGrade: String(data.minGrade),
          requireExam: data.requireExam,
          validity: data.validityMonths == null ? "" : String(data.validityMonths),
          autoIssue: data.autoIssue,
          signerIds: data.signers.filter((s) => s.selected).map((s) => s.id),
          required: Object.fromEntries(data.items.map((i) => [i.id, i.required])),
        }
      : null,
  );
  const disabled = !data?.canEdit || pending;

  function save() {
    if (!data || !state) return;
    start(async () => {
      const r = await updateCertificateSettingsAction(data.courseId, {
        minGrade: state.minGrade,
        requireExam: state.requireExam,
        validityMonths: state.validity === "" ? null : state.validity,
        autoIssue: state.autoIssue,
        signerIds: state.signerIds,
        required: Object.entries(state.required).map(([id, required]) => ({ id, required })),
      });
      if (!r.success) {
        toast.error(r.error);
        return;
      }
      toast.success("Guardaste las condiciones del certificado");
      router.refresh();
    });
  }

  const examText = data
    ? data.exam
      ? `${state?.requireExam ? "Obligatorio" : "Opcional"} · ${
          data.exam.maxAttempts == null
            ? "intentos libres"
            : `${data.exam.maxAttempts} ${data.exam.maxAttempts === 1 ? "intento" : "intentos"}`
        }`
      : "Sin examen final"
    : null;

  const signerRows = data ? data.signers.length : Math.max(signersHint ?? 2, 0);

  return (
    <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <PanelGroup title="Condiciones para obtenerlo">
          <FormCard>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field
                label="Nota mínima"
                htmlFor="cert-min"
                hint="Promedio de las evaluaciones del curso."
              >
                {state ? (
                  <select
                    id="cert-min"
                    className={INPUT}
                    disabled={disabled}
                    value={state.minGrade}
                    onChange={(e) => setState({ ...state, minGrade: e.target.value })}
                  >
                    {range(21).map((n) => (
                      <option key={n} value={n}>
                        {n} de 20
                      </option>
                    ))}
                  </select>
                ) : (
                  <SelectBone w="3.5em" />
                )}
              </Field>
              <Field label="Examen final" htmlFor="cert-exam" hint="Se configura en Evaluaciones.">
                {state && data ? (
                  <select
                    id="cert-exam"
                    className={INPUT}
                    disabled={disabled || !data.exam}
                    value={state.requireExam ? "1" : "0"}
                    onChange={(e) => setState({ ...state, requireExam: e.target.value === "1" })}
                  >
                    {data.exam ? (
                      <>
                        <option value="1">{examText?.replace("Opcional", "Obligatorio")}</option>
                        <option value="0">{examText?.replace("Obligatorio", "Opcional")}</option>
                      </>
                    ) : (
                      <option value={state.requireExam ? "1" : "0"}>Sin examen final</option>
                    )}
                  </select>
                ) : (
                  <SelectBone w="10em" />
                )}
              </Field>
            </div>

            <div className="flex flex-col gap-1">
              <p className="text-muted-foreground pb-3 text-[12px] tracking-[0.01em]">
                Tareas obligatorias: el alumno debe tenerlas aprobadas.
              </p>
              {data && state ? (
                data.items.length === 0 ? (
                  <p className="text-muted-foreground py-2 text-[14px]">
                    El curso no tiene tareas ni quizzes todavía.
                  </p>
                ) : (
                  data.items.map((it) => (
                    <label
                      key={it.id}
                      className="flex min-h-[62px] cursor-pointer items-center gap-3"
                    >
                      <Checkbox
                        checked={state.required[it.id] ?? false}
                        disabled={disabled}
                        label={`${it.title} obligatoria`}
                        onChange={(v) =>
                          setState({ ...state, required: { ...state.required, [it.id]: v } })
                        }
                      />
                      <span className="flex min-w-0 flex-col leading-[1.45]">
                        <span className="text-foreground truncate text-[14px]">{it.title}</span>
                        <span className="text-muted-foreground truncate text-[14px]">
                          {it.blockLabel} ·{" "}
                          {it.kind === "QUIZ"
                            ? state.required[it.id]
                              ? "quiz"
                              : "opcional"
                            : "tarea"}
                        </span>
                      </span>
                    </label>
                  ))
                )
              ) : itemsHint === 0 ? (
                <p className="text-muted-foreground py-2 text-[14px]">
                  El curso no tiene tareas ni quizzes todavía.
                </p>
              ) : (
                range(itemsHint ?? TYPICAL_ITEMS).map((i) => (
                  <div key={i} className="flex min-h-[62px] items-center gap-3">
                    <Bone className="size-6 rounded-[7px]" />
                    <span className="flex min-w-0 flex-1 flex-col leading-[1.45]">
                      <TextBone className="text-[14px]" w={widthAt(i, 2)} />
                      <TextBone className="text-[14px]" w="7em" />
                    </span>
                  </div>
                ))
              )}
              <p className="text-muted-foreground pt-3 text-[12px] tracking-[0.01em]">
                Las marcas de «revisado» solo guían al alumno; no cuentan para el certificado.
              </p>
            </div>
          </FormCard>
        </PanelGroup>

        <PanelGroup title="Firmantes">
          <FormCard className="gap-3">
            {signerRows === 0 && data ? (
              <p className="text-muted-foreground py-2 text-[14px]">
                Aún no hay firmantes. Regístralos en{" "}
                <Link href={SETTINGS_HREF} className="text-foreground underline">
                  Configuración › Certificados
                </Link>
                .
              </p>
            ) : (
              range(signerRows).map((i) => {
                const s = data?.signers[i];
                const on = s && state ? state.signerIds.includes(s.id) : true;
                return (
                  <div key={s?.id ?? i} className="flex min-h-[56px] items-center gap-3">
                    {s && state ? (
                      <Checkbox
                        size="sm"
                        checked={on}
                        disabled={disabled}
                        label={`Firma ${s.name}`}
                        onChange={(v) =>
                          setState({
                            ...state,
                            signerIds: v
                              ? [...state.signerIds, s.id]
                              : state.signerIds.filter((x) => x !== s.id),
                          })
                        }
                      />
                    ) : (
                      <Bone className="size-5 rounded-[6px]" />
                    )}
                    <span className="flex min-w-0 flex-1 flex-col leading-[1.45]">
                      {s ? (
                        <>
                          <span className="text-foreground truncate text-[14px]">{s.name}</span>
                          <span className="text-muted-foreground truncate text-[14px]">
                            {s.role}
                          </span>
                        </>
                      ) : (
                        <>
                          <TextBone className="text-[14px]" w={widthAt(i, 3)} />
                          <TextBone className="text-[14px]" w="7em" />
                        </>
                      )}
                    </span>
                    {s ? (
                      s.hasSignature ? (
                        <StatusBadge label="Firma subida" tone="success" />
                      ) : (
                        <>
                          <StatusBadge label="Falta firma" tone="warning" />
                          <Link
                            href={SETTINGS_HREF}
                            className={buttonVariants({ variant: "secondary" })}
                          >
                            <Upload aria-hidden className="size-4" />
                            Subir firma
                          </Link>
                        </>
                      )
                    ) : (
                      <BadgeBone w="w-[96px]" />
                    )}
                  </div>
                );
              })
            )}
            <p className="text-muted-foreground pt-1 text-[12px] tracking-[0.01em]">
              Los firmantes se eligen entre los registrados en Configuración › Certificados.
            </p>
          </FormCard>
        </PanelGroup>

        <PanelGroup title="Vigencia y emisión">
          <FormCard>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Vigencia" htmlFor="cert-valid">
                {state ? (
                  <select
                    id="cert-valid"
                    className={INPUT}
                    disabled={disabled}
                    value={state.validity}
                    onChange={(e) => setState({ ...state, validity: e.target.value })}
                  >
                    {VALIDITY.some((v) => v.value === state.validity) ? null : (
                      <option value={state.validity}>
                        {state.validity} meses desde la emisión
                      </option>
                    )}
                    {VALIDITY.map((v) => (
                      <option key={v.value} value={v.value}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <SelectBone w="10em" />
                )}
              </Field>
              <Field
                label="Emisión"
                htmlFor="cert-issue"
                hint={
                  state && state.autoIssue
                    ? "Al aprobar, se emite y se envía al alumno por correo."
                    : "Al aprobar, el alumno pasa a Certificados › Por emitir."
                }
              >
                {state ? (
                  <select
                    id="cert-issue"
                    className={INPUT}
                    disabled={disabled}
                    value={state.autoIssue ? "auto" : "manual"}
                    onChange={(e) => setState({ ...state, autoIssue: e.target.value === "auto" })}
                  >
                    <option value="manual">La organización revisa y emite</option>
                    <option value="auto">Se emite solo al aprobar</option>
                  </select>
                ) : (
                  <SelectBone w="13em" />
                )}
              </Field>
            </div>
          </FormCard>
        </PanelGroup>

        <div className="flex justify-end">
          <Button disabled={!data?.canEdit || pending} onClick={save}>
            {pending ? "Guardando…" : "Guardar condiciones"}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-5 xl:sticky xl:top-4 xl:w-[296px] xl:shrink-0">
        <PanelGroup title="Vista previa del certificado">
          <ListCard className="flex flex-col gap-4 p-4">
            <span className="border-border bg-popover inline-flex h-9 w-fit max-w-full items-center gap-2 rounded-full border px-3 text-[14px] font-medium">
              {data || orgHint ? (
                <>
                  <span
                    aria-hidden
                    className="size-3.5 shrink-0 rounded-[4px]"
                    style={{ backgroundColor: data?.accentColor ?? orgHint?.accentColor }}
                  />
                  <span className="truncate">{data?.orgName ?? orgHint?.name}</span>
                </>
              ) : (
                <>
                  <Bone className="size-3.5 rounded-[4px]" />
                  <InlineBone w="7em" />
                </>
              )}
            </span>
            <div className="bg-muted border-border flex flex-col rounded-[var(--radius-md)] border px-[5px] pb-[5px]">
              <span className="flex items-center gap-2 px-2.5 py-2.5 text-[14px] font-medium">
                {data || orgHint ? (
                  <span
                    aria-hidden
                    className="size-3.5 shrink-0 rounded-[4px]"
                    style={{ backgroundColor: data?.accentColor ?? orgHint?.accentColor }}
                  />
                ) : (
                  <Bone className="size-3.5 rounded-[4px]" />
                )}
                Certificado de aprobación
              </span>
              <div className="bg-popover border-border flex flex-col gap-1 rounded-[var(--radius-sm)] border p-4">
                <span className="text-foreground truncate text-[22px] font-light leading-[1.2] tracking-[-0.01em]">
                  {previewName}
                </span>
                <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
                  {courseTitle}
                </span>
              </div>
            </div>
            <p className="text-muted-foreground text-[12px] leading-[1.45] tracking-[0.01em]">
              Lleva un código único y un QR a la página pública de verificación.
            </p>
          </ListCard>
        </PanelGroup>
        {data ? (
          <Readiness items={data.readiness} note={null} className="xl:static xl:w-full" />
        ) : (
          <ReadinessBones note={null} className="xl:static xl:w-full" />
        )}
      </div>
    </div>
  );
}
