"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Circle, CircleCheck, Link as LinkIcon } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/avala/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { BadgeBone, Bone, TextBone, widthAt } from "@/components/ui/skeleton";
import { BLOCK_NOUN, blockWindows } from "@/lib/block-schedule";
import {
  clock12,
  limaDate,
  plannedClasses,
  roomProvider,
  WEEKDAYS,
  ymdOf,
  hmOf,
} from "@/lib/edition-schedule";
import { cn } from "@/lib/utils";
import type { EditionClass, EditionForm } from "@/server/services/course-editions.service";
import { saveEditionAction } from "../org-actions";
import { Field, INPUT } from "./dialog-parts";
import { ListCard, PanelGroup } from "./panel-ui";

/**
 * D2 · Nueva edición / editar grupo (Figma 11): datos, calendario de bloques generado desde la
 * fecha de inicio y clases en vivo con su enlace. Con `data = null` es su propio skeleton.
 */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const TZ = "America/Lima";
const DAY_MONTH = new Intl.DateTimeFormat("es-PE", {
  timeZone: TZ,
  day: "numeric",
  month: "short",
});
const DAY_ONLY = new Intl.DateTimeFormat("es-PE", { timeZone: TZ, day: "numeric" });
const MONTH_ONLY = new Intl.DateTimeFormat("es-PE", { timeZone: TZ, month: "short" });
const clean = (s: string) => s.replace(/\./g, "").replace(/ de /g, " ");
const dm = (d: Date) => clean(DAY_MONTH.format(d));
function span(a: Date, b: Date) {
  return MONTH_ONLY.format(a) === MONTH_ONLY.format(b)
    ? `${DAY_ONLY.format(a)} – ${dm(b)}`
    : `${dm(a)} – ${dm(b)}`;
}
const classDay = (ymd: string) => {
  const d = limaDate(ymd);
  return d ? `${WEEKDAYS[new Date(d.getTime() - 5 * 3_600_000).getUTCDay()]!.short} ${dm(d)}` : ymd;
};
function addMinutes(hm: string, min: number) {
  const [h, m] = hm.split(":").map(Number);
  const t = (h! * 60 + m! + min) % (24 * 60);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** Sin datos: filas típicas del calendario y de las clases. */
const TYPICAL_BLOCKS = 6;
const TYPICAL_CLASSES = 4;

export function EditionFormView({
  data,
  slug,
  isNew,
  blocksHint,
}: {
  data: EditionForm | null;
  slug: string;
  /** Skeleton: grupo nuevo (sin clases todavía) o edición de uno existente. */
  isNew?: boolean;
  /** Skeleton: bloques del curso (lo sabe el marco). */
  blocksHint?: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(data?.name ?? "");
  const [startDate, setStartDate] = useState(data?.startDate ?? "");
  const [seats, setSeats] = useState(data?.seats != null ? String(data.seats) : "");
  const [price, setPrice] = useState(data?.pricePen != null ? data.pricePen.toFixed(2) : "");
  const [classes, setClasses] = useState<EditionClass[]>(data?.classes ?? []);
  const [recurrence, setRecurrence] = useState(
    data?.recurrence ?? { weekday: 4, time: "19:00", durationMin: 90 },
  );
  const [editingRec, setEditingRec] = useState(false);

  const noun = data ? BLOCK_NOUN[data.blockLabel].one : "Semana";
  const start0 = limaDate(startDate);
  const windows =
    data && start0
      ? blockWindows({ label: data.blockLabel, count: data.blocks.length, startsAt: start0 })
      : [];
  const end = windows.at(-1)?.closesAt;
  const missingLinks = classes.filter((c) => !c.url.trim()).length;

  function generate() {
    if (!start0 || !data) return;
    const planned = plannedClasses(windows, recurrence);
    setClasses((prev) =>
      planned.map((p, i) => ({
        id: null,
        date: ymdOf(p.startsAt),
        time: hmOf(p.startsAt),
        durationMin: recurrence.durationMin,
        url: prev[i]?.url ?? prev[0]?.url ?? "",
        blockIndex: p.blockIndex,
      })),
    );
    setEditingRec(false);
  }

  function save(publish: boolean) {
    if (!data) return;
    start(async () => {
      const r = await saveEditionAction(data.courseId, data.groupId, {
        name,
        startDate,
        seats: seats.trim() === "" ? null : seats,
        pricePen: price.trim() === "" ? null : price.replace(",", "."),
        publish,
        classes: classes.map((c) => ({
          date: c.date,
          time: c.time,
          durationMin: c.durationMin,
          url: c.url,
          blockIndex: c.blockIndex,
        })),
      });
      if (!r.success) {
        toast.error(r.error);
        return;
      }
      toast.success(
        publish
          ? data.groupId
            ? "Guardaste el grupo; la matrícula está abierta"
            : "Creaste el grupo y abriste la matrícula"
          : "Guardaste el grupo",
      );
      router.push(`/panel/cursos/${r.data.slug}/grupos`);
      router.refresh();
    });
  }

  const recText = (() => {
    if (!data) return isNew ? "Sin clases en vivo. Genera una por semana." : null;
    const wd = WEEKDAYS[recurrence.weekday]!;
    const first = classes[0];
    const n = classes.length;
    if (n === 0) return "Sin clases en vivo. Genera una por " + noun.toLowerCase() + ".";
    return `Todos los ${wd.plural} · ${clock12(recurrence.time).replace(/ [ap]\. m\.$/, "")} – ${clock12(
      addMinutes(recurrence.time, recurrence.durationMin),
    )} · desde el ${first ? classDay(first.date).replace(/^\S+ /, "") : "—"} · ${n} ${
      n === 1 ? "clase" : "clases"
    }`;
  })();

  const checklist = data
    ? [
        {
          label: `Fechas de ${data.blocks.length === 1 ? `la ${noun.toLowerCase()}` : `las ${data.blocks.length} ${BLOCK_NOUN[data.blockLabel].many.toLowerCase()}`}`,
          hint: start0 && end ? span(start0, end) : "elige la fecha de inicio",
          done: Boolean(start0) && data.blocks.length > 0,
        },
        {
          label: "Precio y cupos",
          hint: `${price.trim() ? `S/ ${Number(price.replace(",", ".")).toFixed(0)}` : "sin precio"} · ${
            seats.trim() ? `${seats} cupos` : "sin límite"
          }`,
          done: price.trim() !== "",
        },
        {
          label: "Enlaces de clases en vivo",
          hint:
            classes.length === 0
              ? "sin clases (opcional)"
              : missingLinks > 0
                ? `falta ${missingLinks} de ${classes.length} (opcional)`
                : `${classes.length} de ${classes.length}`,
          done: classes.length > 0 && missingLinks === 0,
        },
      ]
    : null;

  return (
    <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
      <PanelGroup
        className="min-w-0 xl:flex-1"
        title={
          data ? (
            <span className="block truncate">
              {`${data.groupId ? "Editar edición" : "Nueva edición"} · ${name || "Sin nombre"}`}
            </span>
          ) : (
            <TextBone w="14em" />
          )
        }
        aside={
          data ? (
            data.published ? (
              "Matrícula abierta"
            ) : (
              "Borrador"
            )
          ) : isNew ? (
            "Borrador"
          ) : (
            <TextBone w="4em" />
          )
        }
      >
        <ListCard className="flex flex-col gap-8 p-5">
          <section className="flex flex-col gap-3">
            <h3 className="text-foreground text-[20px] leading-[1.2] tracking-[-0.01em]">
              Datos del grupo
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.3fr_0.8fr_1.1fr]">
              <Field label="Nombre" htmlFor="ed-name">
                {data ? (
                  <input
                    id="ed-name"
                    className={INPUT}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={60}
                  />
                ) : (
                  <InputBone w="70%" />
                )}
              </Field>
              <Field
                label="Inicio"
                htmlFor="ed-start"
                hint={
                  data ? (
                    end ? (
                      `${data.blocks.length === 1 ? "Termina" : "Terminan"} el ${dm(end)}`
                    ) : (
                      "Agrega bloques en Contenido"
                    )
                  ) : (
                    <TextBone w="7.5em" />
                  )
                }
              >
                {data ? (
                  <input
                    id="ed-start"
                    type="date"
                    className={INPUT}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                ) : (
                  <InputBone w="60%" />
                )}
              </Field>
              <Field label="Cupos" htmlFor="ed-seats">
                {data ? (
                  <input
                    id="ed-seats"
                    type="number"
                    min={1}
                    inputMode="numeric"
                    placeholder="Sin límite"
                    className={INPUT}
                    value={seats}
                    onChange={(e) => setSeats(e.target.value)}
                  />
                ) : (
                  <InputBone w="2em" />
                )}
              </Field>
              <Field
                label="Precio (S/)"
                htmlFor="ed-price"
                hint={data ? data.paymentMethods : <TextBone w="70%" />}
              >
                {data ? (
                  <input
                    id="ed-price"
                    inputMode="decimal"
                    className={INPUT}
                    value={price}
                    disabled={!data.canEditPrice}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                ) : (
                  <InputBone w="4em" />
                )}
              </Field>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h3 className="text-foreground text-[20px] leading-[1.2] tracking-[-0.01em]">
                Calendario de {data ? BLOCK_NOUN[data.blockLabel].many.toLowerCase() : "semanas"}
              </h3>
              <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
                Generado desde la fecha de inicio. Cada bloque se abre solo en su fecha.
              </p>
            </div>
            <div className="border-border overflow-x-auto rounded-[var(--radius-md)] border">
              <table className="w-full min-w-[620px] table-fixed text-left">
                <thead>
                  <tr className="bg-muted text-muted-foreground border-border border-b text-[11px] uppercase tracking-[0.08em]">
                    <th className="w-[32%] px-3.5 py-3 font-medium">{noun}</th>
                    <th className="w-[19%] px-3.5 py-3 font-medium">Fechas</th>
                    <th className="w-[29%] px-3.5 py-3 font-medium">Clase en vivo</th>
                    <th className="px-3.5 py-3 text-right font-medium">Apertura</th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {data ? (
                    data.blocks.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="text-muted-foreground px-3.5 py-6 text-center text-[14px]"
                        >
                          El curso aún no tiene bloques. Agrégalos en{" "}
                          <Link
                            href={`/panel/cursos/${data.courseSlug}/contenido`}
                            className="text-foreground underline"
                          >
                            Contenido
                          </Link>
                          .
                        </td>
                      </tr>
                    ) : (
                      data.blocks.map((b, i) => {
                        const w = windows[i];
                        const c = classes.find((x) => x.blockIndex === i);
                        return (
                          <tr key={b.id} className="text-foreground text-[14px]">
                            <td className="px-3.5 py-3 leading-[1.4]">
                              <span className="block truncate" title={b.title}>
                                {i + 1} · {b.title}
                              </span>
                            </td>
                            <td className="truncate whitespace-nowrap px-3.5 py-3 font-mono text-[12px]">
                              {w ? span(w.opensAt, w.closesAt) : "—"}
                            </td>
                            <td className="truncate whitespace-nowrap px-3.5 py-3 font-mono text-[12px]">
                              {c ? `${classDay(c.date)} ${clock12(c.time)}` : "—"}
                            </td>
                            <td className="px-3.5 py-3 text-right">
                              <StatusBadge label="Automática" tone="neutral" />
                            </td>
                          </tr>
                        );
                      })
                    )
                  ) : (
                    range(blocksHint ?? TYPICAL_BLOCKS).map((i) => (
                      <tr key={i} className="text-[14px]">
                        <td className="px-3.5 py-3 leading-[1.4]">
                          <TextBone w={widthAt(i, 2)} />
                        </td>
                        <td className="truncate whitespace-nowrap px-3.5 py-3 font-mono text-[12px]">
                          <TextBone w="7em" />
                        </td>
                        <td className="truncate whitespace-nowrap px-3.5 py-3 font-mono text-[12px]">
                          <TextBone w="10em" />
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <StatusBadge label="Automática" tone="neutral" />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h3 className="text-foreground text-[20px] leading-[1.2] tracking-[-0.01em]">
                Clases en vivo
              </h3>
              <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
                Pega el enlace de tu reunión. Avala no crea la sala ni graba: solo muestra el botón
                «Unirse» a los alumnos 15 min antes.
              </p>
            </div>

            <div className="bg-muted flex min-h-11 items-center gap-3 rounded-[var(--radius-sm)] px-3.5 py-2">
              <CalendarDays aria-hidden className="text-muted-foreground size-4 shrink-0" />
              <span className="text-foreground min-w-0 flex-1 truncate text-[14px]">
                {recText ?? <TextBone w="60%" />}
              </span>
              <button
                type="button"
                disabled={!data}
                onClick={() => setEditingRec((v) => !v)}
                className="text-link text-[14px] font-medium hover:underline disabled:opacity-50"
              >
                {editingRec ? "Cerrar" : classes.length ? "Editar" : "Programar"}
              </button>
            </div>

            {editingRec && data && (
              <div className="border-border bg-popover grid items-end gap-3 rounded-[var(--radius-md)] border p-4 sm:grid-cols-[1fr_1fr_1fr_auto]">
                <Field label="Día" htmlFor="rec-day">
                  <select
                    id="rec-day"
                    className={INPUT}
                    value={recurrence.weekday}
                    onChange={(e) =>
                      setRecurrence({ ...recurrence, weekday: Number(e.target.value) })
                    }
                  >
                    {WEEKDAYS.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.long}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Hora" htmlFor="rec-time">
                  <input
                    id="rec-time"
                    type="time"
                    className={INPUT}
                    value={recurrence.time}
                    onChange={(e) => setRecurrence({ ...recurrence, time: e.target.value })}
                  />
                </Field>
                <Field label="Duración (min)" htmlFor="rec-dur">
                  <input
                    id="rec-dur"
                    type="number"
                    min={15}
                    step={15}
                    className={INPUT}
                    value={recurrence.durationMin}
                    onChange={(e) =>
                      setRecurrence({ ...recurrence, durationMin: Number(e.target.value) || 90 })
                    }
                  />
                </Field>
                <Button type="button" onClick={generate} disabled={!start0}>
                  Generar clases
                </Button>
              </div>
            )}

            {(data ? classes.length > 0 : !isNew) && (
              <div className="border-border divide-border divide-y rounded-[var(--radius-md)] border">
                {data
                  ? classes.map((c, i) => {
                      const provider = roomProvider(c.url);
                      return (
                        <div
                          key={`${c.date}-${i}`}
                          className="flex flex-wrap items-center gap-3 px-3.5 py-2.5"
                        >
                          <span className="text-foreground w-[164px] shrink-0 whitespace-nowrap font-mono text-[12px]">
                            {classDay(c.date)}
                            {c.blockIndex != null && ` · ${noun.toLowerCase()} ${c.blockIndex + 1}`}
                          </span>
                          <label className="bg-popover border-input focus-within:ring-ring flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-[var(--radius-sm)] border px-2.5 focus-within:ring-2">
                            <LinkIcon
                              aria-hidden
                              className="text-muted-foreground size-3.5 shrink-0"
                            />
                            <span className="sr-only">
                              Enlace de la clase del {classDay(c.date)}
                            </span>
                            <input
                              type="url"
                              value={c.url}
                              placeholder="Pegar enlace de Zoom, Meet o Teams"
                              onChange={(e) =>
                                setClasses((cs) =>
                                  cs.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)),
                                )
                              }
                              className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent font-mono text-[12px] outline-none"
                            />
                          </label>
                          {provider ? (
                            <StatusBadge label={provider} tone="success" />
                          ) : c.url.trim() ? (
                            <StatusBadge label="Otro enlace" tone="neutral" />
                          ) : (
                            <StatusBadge label="Falta enlace" tone="warning" />
                          )}
                        </div>
                      );
                    })
                  : range(blocksHint ?? TYPICAL_CLASSES).map((i) => (
                      <div key={i} className="flex flex-wrap items-center gap-3 px-3.5 py-2.5">
                        <TextBone
                          className="w-[164px] shrink-0 whitespace-nowrap font-mono text-[12px]"
                          w="85%"
                        />
                        <Bone className="h-9 min-w-[180px] flex-1 rounded-[var(--radius-sm)]" />
                        <BadgeBone w="w-[64px]" />
                      </div>
                    ))}
              </div>
            )}
          </section>
        </ListCard>
      </PanelGroup>

      <div className="flex flex-col gap-4 xl:sticky xl:top-4 xl:w-[306px] xl:shrink-0">
        <PanelGroup title="Antes de abrir matrícula">
          <div className="bg-popover border-border divide-border flex flex-col divide-y rounded-[var(--radius-md)] border">
            {(checklist ?? range(3).map(() => null)).map((it, i) => (
              <div key={i} className="flex items-start gap-3 px-3 py-3">
                {it?.done ? (
                  <CircleCheck aria-hidden className="text-success mt-0.5 size-4 shrink-0" />
                ) : (
                  <Circle aria-hidden className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                )}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                  {it ? (
                    <>
                      <span className="text-foreground text-[14px]">{it.label}</span>
                      <span
                        className={cn(
                          "text-[12px] tracking-[0.01em]",
                          it.done ? "text-muted-foreground" : "text-warning-foreground",
                        )}
                      >
                        {it.hint}
                      </span>
                    </>
                  ) : (
                    <>
                      <TextBone className="text-[14px]" w={widthAt(i, 1)} />
                      <TextBone className="text-[12px] tracking-[0.01em]" w="50%" />
                    </>
                  )}
                </span>
              </div>
            ))}
          </div>
        </PanelGroup>
        {data?.published ? (
          <Button size="lg" disabled={pending} onClick={() => save(true)}>
            {pending ? "Guardando…" : "Guardar cambios"}
          </Button>
        ) : (
          <>
            <Button
              size="lg"
              disabled={!data || pending || !start0 || !name.trim()}
              onClick={() => save(true)}
            >
              {pending
                ? "Guardando…"
                : data?.groupId
                  ? "Abrir matrícula"
                  : "Crear grupo y abrir matrícula"}
            </Button>
            <Button
              variant="secondary"
              disabled={!data || pending || !start0 || !name.trim()}
              onClick={() => save(false)}
            >
              Guardar como borrador
            </Button>
          </>
        )}
        <p className="text-muted-foreground text-[12px] leading-[1.45] tracking-[0.01em]">
          Al abrir la matrícula el grupo aparece en la página pública del curso. Puedes editar
          fechas y enlaces después.
        </p>
        <Link
          href={`/panel/cursos/${slug}/grupos`}
          className={cn(buttonVariants({ variant: "ghost" }), "self-start")}
        >
          Volver a Grupos
        </Link>
      </div>
    </div>
  );
}

function InputBone({ w }: { w: string }) {
  return (
    <div className={cn(INPUT, "flex items-center")}>
      <TextBone className="text-[15px]" w={w} />
    </div>
  );
}
