"use client";

import { useState } from "react";
import { Check, ChevronDown, FileCheck, FileText, PlayCircle, Video } from "lucide-react";
import { OrgMark } from "@/components/avala/org-mark";
import { StatusBadge } from "@/components/avala/status-badge";
import { cn } from "@/lib/utils";

type DemoItem = {
  id: string;
  title: string;
  meta: string;
  icon: typeof Video;
  live?: boolean;
};

type DemoWeek = { id: string; label: string; title: string; items: DemoItem[] };

const WEEKS: DemoWeek[] = [
  {
    id: "w1",
    label: "Semana 01",
    title: "Protección contra caídas",
    items: [
      { id: "a", title: "Uso correcto del arnés", meta: "Video · YouTube · 18 min", icon: PlayCircle },
      { id: "b", title: "Material de estudio 01", meta: "Material · Google Drive", icon: FileText },
    ],
  },
  {
    id: "w2",
    label: "Semana 02",
    title: "Líneas de vida y anclajes",
    items: [
      { id: "c", title: "Cálculo del factor de caída", meta: "Video · YouTube · 25 min", icon: PlayCircle },
      { id: "d", title: "Clase en vivo · Casos reales", meta: "Clase en vivo · Zoom · jue 7:00 p. m.", icon: Video, live: true },
      { id: "e", title: "Checklist de inspección", meta: "Material · PDF", icon: FileText },
    ],
  },
];

const TOTAL = WEEKS.reduce((n, w) => n + w.items.length, 0);

/**
 * Demo interactiva del aula para la landing: semanas con recursos enlazados
 * (YouTube, Drive, Zoom). Se puede abrir/cerrar cada semana y marcar recursos;
 * al completar todo aparece el certificado.
 */
export function HeroClassroomDemo() {
  const [done, setDone] = useState<Set<string>>(() => new Set(["a", "b"]));
  const [open, setOpen] = useState<Set<string>>(() => new Set(["w2"]));

  const count = done.size;
  const complete = count === TOTAL;
  const percent = Math.round((count / TOTAL) * 100);

  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };

  return (
    <div className="relative mx-auto w-full max-w-[540px] pb-14">
      <div
        aria-label="Demostración del aula virtual"
        className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-card shadow-[0_2px_4px_rgba(11,18,32,0.05),0_16px_40px_rgba(11,18,32,0.10)]"
      >
        {/* Barra de ventana */}
        <div className="flex items-center gap-2 border-b border-border bg-muted px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-input" />
            <span className="size-2.5 rounded-full bg-input" />
            <span className="size-2.5 rounded-full bg-input" />
          </span>
          <span className="ml-2 truncate font-mono text-[11px] text-muted-foreground">
            aula.alturasegura.pe/campus
          </span>
        </div>

        {/* Cabecera del curso */}
        <div className="flex items-center justify-between gap-4 px-4 pb-3 pt-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <OrgMark name="Altura Segura SAC" accentColor="#e8590c" size="md" />
            <div className="min-w-0">
              <p className="truncate text-[12px] text-muted-foreground">Altura Segura SAC</p>
              <p className="truncate text-[15px] font-medium text-foreground">Trabajo seguro en altura</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span className="text-[12px] tabular-nums text-muted-foreground">
              <span className="font-medium text-foreground">{count}</span> de {TOTAL}
            </span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-progress-track">
              <div
                className={cn(
                  "h-full rounded-full transition-[width,background-color] duration-500 ease-out motion-reduce:transition-none",
                  complete ? "bg-progress-complete" : "bg-progress"
                )}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Semanas */}
        <div className="flex flex-col gap-2 px-3 pb-3 sm:px-4 sm:pb-4">
          {WEEKS.map((week) => {
            const isOpen = open.has(week.id);
            const weekDone = week.items.every((i) => done.has(i.id));
            return (
              <div key={week.id} className="overflow-hidden rounded-[var(--radius-lg)] border border-border bg-popover">
                <button
                  type="button"
                  onClick={() => setOpen((s) => toggle(s, week.id))}
                  aria-expanded={isOpen}
                  className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-muted/60 active:bg-muted"
                >
                  <span className="w-[62px] shrink-0 font-mono text-[11px] text-muted-foreground">{week.label}</span>
                  <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{week.title}</span>
                  {weekDone && (
                    <span className="text-[11px] text-success-foreground">Completa</span>
                  )}
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                      isOpen && "rotate-180"
                    )}
                  />
                </button>
                <div
                  className={cn(
                    "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  )}
                >
                  <ul className="min-h-0 divide-y divide-border overflow-hidden border-t border-border" inert={!isOpen}>
                    {week.items.map((item) => {
                      const checked = done.has(item.id);
                      const Icon = item.icon;
                      return (
                        <li key={item.id} className="flex items-center gap-3 py-2 pl-3.5 pr-2">
                          <span
                            className={cn(
                              "flex size-8 shrink-0 items-center justify-center rounded-[10px]",
                              item.live ? "bg-danger-subtle text-danger-foreground" : "bg-muted text-foreground"
                            )}
                          >
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-foreground">{item.title}</span>
                            <span className="block truncate text-[11px] text-muted-foreground">{item.meta}</span>
                          </span>
                          {item.live && <StatusBadge label="En vivo" tone="danger" className="hidden sm:inline-flex" />}
                          <button
                            type="button"
                            aria-pressed={checked}
                            aria-label={checked ? `Desmarcar ${item.title}` : `Marcar ${item.title} como revisado`}
                            onClick={() => setDone((s) => toggle(s, item.id))}
                            className="flex size-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90"
                          >
                            <span
                              className={cn(
                                "flex size-[20px] items-center justify-center rounded-full border-[1.5px] transition-colors duration-150",
                                checked
                                  ? "border-success bg-success text-white"
                                  : "border-input bg-card text-transparent hover:border-muted-foreground"
                              )}
                            >
                              <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            );
          })}

          <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-border px-3.5 py-3">
            <FileCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
              Examen final · nota mínima <span className="font-mono text-foreground">14/20</span>
            </span>
          </div>
        </div>
      </div>

      {/* Certificado: se materializa al completar el curso */}
      <div
        aria-live="polite"
        className={cn(
          "absolute -bottom-1 left-1/2 w-[86%] max-w-[380px] -translate-x-1/2 rounded-[var(--radius-lg)] border border-border bg-popover/90 p-3 shadow-[0_8px_24px_rgba(11,18,32,0.14)] backdrop-blur-xl transition-[opacity,transform,filter] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity sm:left-auto sm:right-[-12px] sm:translate-x-0",
          complete
            ? "translate-y-0 scale-100 opacity-100 blur-0"
            : "pointer-events-none translate-y-3 scale-95 opacity-0 blur-[2px]"
        )}
      >
        {complete && (
          <div className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success">
              <Check className="size-[18px]" strokeWidth={2.5} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-foreground">Certificado emitido</p>
              <p className="truncate font-mono text-[11px] text-muted-foreground">avala.pe/v/AVL-7Q4K-2M9X</p>
            </div>
            <StatusBadge label="Válido" tone="success" />
          </div>
        )}
      </div>

      <p
        className={cn(
          "absolute bottom-2 left-0 right-0 text-center text-[12px] text-muted-foreground transition-opacity duration-300",
          complete && "opacity-0"
        )}
      >
        Prueba: marca los recursos de la semana 02.
      </p>
    </div>
  );
}
