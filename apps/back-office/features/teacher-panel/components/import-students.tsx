"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import {
  AlertTriangle,
  Check,
  CircleCheck,
  Download,
  FileText,
  Plus,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/avala/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  CSV_MAX_ROWS,
  CSV_TEMPLATE,
  errorsCsv,
  parseStudentsCsv,
  type CsvCheckedRow,
  type CsvStudent,
} from "@/lib/csv-import";
import { cn } from "@/lib/utils";
import { importStudentsAction, previewImportAction } from "../org-actions";
import { Backdrop, CENTER_POPUP, DialogHead, Field, INPUT } from "./dialog-parts";
import { Cell, DataTable, PanelGroup, Row } from "./panel-ui";

/**
 * P6 · Importar alumnos por CSV (Archivo → Revisión → Invitar) e «Invitar alumnos» a mano, que
 * comparte la revisión y el envío. Cada fila válida recibe una invitación al grupo elegido.
 */

export type ImportMode = "csv" | "manual";
type Step = 1 | 2 | 3;

const PREVIEW_ROWS = 50;
const mask = (dni: string) => (dni ? `••••${dni.slice(-4)}` : "—");

function download(name: string, text: string) {
  const blob = new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function ImportStudentsDialog({
  mode,
  onClose,
  courseId,
  courseTitle,
  groups,
  defaultGroupId,
}: {
  mode: ImportMode | null;
  onClose: () => void;
  courseId: string;
  courseTitle: string;
  groups: { id: string; label: string }[];
  defaultGroupId: string | null;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [groupId, setGroupId] = useState<string>(defaultGroupId ?? groups[0]?.id ?? "");
  const [file, setFile] = useState<{ name: string; columns: string[]; total: number } | null>(null);
  const [checked, setChecked] = useState<CsvCheckedRow[] | null>(null);
  const [manual, setManual] = useState<CsvStudent[]>([blankRow(2)]);
  const [result, setResult] = useState<{ invited: number; sent: number; skipped: number } | null>(
    null,
  );
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const ok = checked?.filter((r) => r.result.ok).length ?? 0;
  const bad = (checked?.length ?? 0) - ok;

  function review(rows: CsvStudent[]) {
    start(async () => {
      const r = await previewImportAction(courseId, rows);
      if (!r.success) {
        toast.error(r.error);
        return;
      }
      setChecked(r.data);
      setStep(2);
    });
  }

  async function onFile(f: File) {
    const text = await f.text();
    const parsed = parseStudentsCsv(text);
    if (parsed.error) {
      toast.error(parsed.error);
      return;
    }
    if (parsed.rows.length > CSV_MAX_ROWS) {
      toast.error(`El archivo tiene más de ${CSV_MAX_ROWS} filas. Divídelo en partes.`);
      return;
    }
    setFile({ name: f.name, columns: parsed.columns, total: parsed.rows.length });
    review(parsed.rows);
  }

  function invite() {
    if (!checked) return;
    const rows = checked
      .filter((r) => r.result.ok)
      .map((r) => ({ row: r.row, name: r.name, dni: r.dni, email: r.email, phone: r.phone }));
    start(async () => {
      const r = await importStudentsAction(courseId, groupId || null, rows);
      if (!r.success) {
        toast.error(r.error);
        return;
      }
      setResult(r.data);
      setStep(3);
      router.refresh();
    });
  }

  const title = mode === "manual" ? "Invitar alumnos" : "Importar alumnos";

  return (
    <Dialog.Root
      open={mode !== null}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <Dialog.Portal>
        <Backdrop />
        <Dialog.Popup className={cn(CENTER_POPUP, "max-w-[880px]")}>
          <DialogHead title={title} description={courseTitle} />

          <ol className="flex flex-wrap items-center gap-4" aria-label="Pasos">
            {[mode === "manual" ? "Alumnos" : "Archivo", "Revisión", "Invitar"].map((label, i) => {
              const n = (i + 1) as Step;
              const done = n < step;
              const current = n === step;
              return (
                <li
                  key={label}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex items-center gap-2 text-[14px]",
                    current || done ? "text-foreground font-medium" : "text-muted-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full text-[12px]",
                      done || current
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {done ? <Check aria-hidden className="size-3.5" strokeWidth={2.5} /> : n}
                  </span>
                  {label}
                </li>
              );
            })}
          </ol>

          {step === 1 && (
            <div className="flex flex-col gap-5">
              {groups.length > 0 && (
                <Field
                  label="Grupo"
                  htmlFor="imp-group"
                  hint="Al aceptar la invitación quedan matriculados en este grupo."
                >
                  <select
                    id="imp-group"
                    className={INPUT}
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value)}
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              {mode === "csv" ? (
                <>
                  <button
                    type="button"
                    onClick={() => input.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const f = e.dataTransfer.files[0];
                      if (f) void onFile(f);
                    }}
                    disabled={pending}
                    className="border-border bg-popover hover:bg-muted/60 flex min-h-[160px] flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-dashed px-6 py-8 text-center transition-colors"
                  >
                    <Upload aria-hidden className="text-muted-foreground size-6" />
                    <span className="text-foreground text-[15px] font-medium">
                      {pending ? "Revisando…" : "Arrastra tu archivo CSV o haz clic para elegirlo"}
                    </span>
                    <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
                      Columnas: nombre, DNI, correo y celular (opcional). Hasta {CSV_MAX_ROWS}{" "}
                      filas.
                    </span>
                  </button>
                  <input
                    ref={input}
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    aria-label="Archivo CSV"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onFile(f);
                      e.target.value = "";
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-muted-foreground min-w-[200px] flex-1 text-[12px] tracking-[0.01em]">
                      ¿Lo armas en Excel? Guarda como «CSV UTF-8». Aceptamos «,» o «;».
                    </p>
                    <Button
                      variant="secondary"
                      onClick={() => download("plantilla-alumnos.csv", CSV_TEMPLATE)}
                    >
                      <Download aria-hidden className="size-4" />
                      Descargar plantilla
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-col gap-3">
                    {manual.map((r, i) => (
                      <div
                        key={r.row}
                        className="grid items-end gap-3 sm:grid-cols-[1.4fr_0.8fr_1.4fr_0.9fr_auto]"
                      >
                        <Field
                          label={i === 0 ? "Nombre" : <span className="sr-only">Nombre</span>}
                          htmlFor={`m-n-${r.row}`}
                        >
                          <input
                            id={`m-n-${r.row}`}
                            className={INPUT}
                            value={r.name}
                            onChange={(e) =>
                              setManual((m) =>
                                m.map((x) =>
                                  x.row === r.row ? { ...x, name: e.target.value } : x,
                                ),
                              )
                            }
                          />
                        </Field>
                        <Field
                          label={i === 0 ? "DNI" : <span className="sr-only">DNI</span>}
                          htmlFor={`m-d-${r.row}`}
                        >
                          <input
                            id={`m-d-${r.row}`}
                            inputMode="numeric"
                            className={INPUT}
                            value={r.dni}
                            onChange={(e) =>
                              setManual((m) =>
                                m.map((x) => (x.row === r.row ? { ...x, dni: e.target.value } : x)),
                              )
                            }
                          />
                        </Field>
                        <Field
                          label={i === 0 ? "Correo" : <span className="sr-only">Correo</span>}
                          htmlFor={`m-e-${r.row}`}
                        >
                          <input
                            id={`m-e-${r.row}`}
                            type="email"
                            className={INPUT}
                            value={r.email}
                            onChange={(e) =>
                              setManual((m) =>
                                m.map((x) =>
                                  x.row === r.row ? { ...x, email: e.target.value } : x,
                                ),
                              )
                            }
                          />
                        </Field>
                        <Field
                          label={i === 0 ? "Celular" : <span className="sr-only">Celular</span>}
                          htmlFor={`m-p-${r.row}`}
                        >
                          <input
                            id={`m-p-${r.row}`}
                            inputMode="tel"
                            className={INPUT}
                            value={r.phone}
                            onChange={(e) =>
                              setManual((m) =>
                                m.map((x) =>
                                  x.row === r.row ? { ...x, phone: e.target.value } : x,
                                ),
                              )
                            }
                          />
                        </Field>
                        <button
                          type="button"
                          aria-label="Quitar fila"
                          disabled={manual.length === 1}
                          onClick={() => setManual((m) => m.filter((x) => x.row !== r.row))}
                          className="text-muted-foreground hover:bg-accent flex size-11 items-center justify-center rounded-[var(--radius-sm)] disabled:opacity-40"
                        >
                          <X aria-hidden className="size-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setManual((m) => [...m, blankRow((m.at(-1)?.row ?? 1) + 1)])}
                      className="text-foreground flex items-center gap-1.5 text-[14px] font-medium underline underline-offset-2"
                    >
                      <Plus aria-hidden className="size-4" />
                      Agregar otro alumno
                    </button>
                    <span className="flex-1" />
                    <Button
                      disabled={pending || manual.every((r) => !r.email.trim())}
                      onClick={() => review(manual.filter((r) => r.name || r.email || r.dni))}
                    >
                      {pending ? "Revisando…" : "Revisar"}
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}

          {step === 2 && checked && (
            <div className="flex flex-col gap-5">
              <div className="bg-popover border-border flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border px-4 py-3">
                <FileText aria-hidden className="text-muted-foreground size-5 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                  <span className="text-foreground truncate text-[14px] font-medium">
                    {file?.name ?? "Alumnos ingresados a mano"}
                  </span>
                  <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
                    {checked.length} {checked.length === 1 ? "fila" : "filas"}
                    {file ? ` · columnas: ${file.columns.join(", ")}` : ""}
                  </span>
                </span>
                <StatusBadge label={`${ok} ${ok === 1 ? "lista" : "listas"}`} tone="success" />
                {bad > 0 && <StatusBadge label={`${bad} con error`} tone="danger" />}
              </div>

              <PanelGroup
                title="Vista previa"
                aside={`${Math.min(checked.length, PREVIEW_ROWS)} de ${checked.length} filas`}
              >
                <DataTable
                  minWidth="min-w-[760px]"
                  head={
                    <>
                      <Cell head className="w-[48px]">
                        Fila
                      </Cell>
                      <Cell head className="flex-1">
                        Nombre
                      </Cell>
                      <Cell head className="w-[100px]">
                        DNI
                      </Cell>
                      <Cell head className="w-[200px]">
                        Correo
                      </Cell>
                      <Cell head className="w-[230px]">
                        Resultado
                      </Cell>
                    </>
                  }
                >
                  {checked.slice(0, PREVIEW_ROWS).map((r) => (
                    <Row
                      key={r.row}
                      className={cn("min-h-11", !r.result.ok && "bg-danger-subtle/60")}
                    >
                      <Cell className="text-muted-foreground w-[48px] text-[13px]">{r.row}</Cell>
                      <Cell className="text-foreground flex-1 text-[14px]">
                        <span className="truncate">{r.name || "—"}</span>
                      </Cell>
                      <Cell className="text-foreground w-[100px] font-mono text-[12px]">
                        {mask(r.dni)}
                      </Cell>
                      <Cell className="text-foreground w-[200px] text-[14px]">
                        <span className="truncate">{r.email || "—"}</span>
                      </Cell>
                      <Cell className="w-[230px] text-[12px] tracking-[0.01em]">
                        {r.result.ok ? (
                          <span className="text-success-foreground flex items-center gap-1.5">
                            <CircleCheck aria-hidden className="size-3.5" />
                            Lista
                          </span>
                        ) : (
                          <span className="text-danger-foreground flex items-center gap-1.5">
                            <AlertTriangle aria-hidden className="size-3.5 shrink-0" />
                            {r.result.error}
                          </span>
                        )}
                      </Cell>
                    </Row>
                  ))}
                </DataTable>
              </PanelGroup>

              <div className="flex flex-wrap items-center gap-3">
                <p className="text-muted-foreground min-w-[200px] flex-1 text-[12px] tracking-[0.01em]">
                  Las filas con error no se importan; puedes corregirlas y subirlas de nuevo.
                </p>
                {bad > 0 ? (
                  <Button
                    variant="secondary"
                    onClick={() => download("errores-alumnos.csv", errorsCsv(checked))}
                  >
                    <Download aria-hidden className="size-4" />
                    Descargar errores
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => setStep(1)}>
                    Volver
                  </Button>
                )}
                <Button disabled={ok === 0 || pending} onClick={invite}>
                  {pending
                    ? "Invitando…"
                    : `${mode === "manual" ? "Invitar" : "Importar"} ${ok} ${ok === 1 ? "alumno" : "alumnos"}`}
                </Button>
              </div>
            </div>
          )}

          {step === 3 && result && (
            <div className="flex flex-col gap-5">
              <div className="bg-success-subtle text-success-foreground flex items-start gap-3 rounded-[var(--radius-md)] px-4 py-3 text-[14px] leading-[1.45]">
                <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>
                  Invitaste a {result.invited} {result.invited === 1 ? "alumno" : "alumnos"}.{" "}
                  {result.sent === result.invited
                    ? "Les llegó el correo con su enlace."
                    : `Salieron ${result.sent} correos; reenvía los que falten desde la lista.`}
                  {result.skipped > 0 && ` ${result.skipped} filas con error quedaron fuera.`}
                </span>
              </div>
              <p className="text-muted-foreground text-[14px] leading-[1.45]">
                Aparecen como «Invitada» hasta que entren; al aceptar quedan matriculados con acceso
                al aula.
              </p>
              <div className="flex justify-end">
                <Dialog.Close className={buttonVariants()}>Listo</Dialog.Close>
              </div>
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function blankRow(row: number): CsvStudent {
  return { row, name: "", dni: "", email: "", phone: "" };
}
