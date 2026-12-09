"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { blockWindows, currentBlockIndex, BLOCK_NOUN } from "@/lib/block-schedule";
import { dayTitle } from "@/lib/panel-format";
import { cn } from "@/lib/utils";
import type { PreviewGroupOption } from "@/server/services/teacher-panel.service";

/** «2026-01-13» en Lima. */
function isoDay(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(d);
}

/** Mediodía de ese día en Lima, para no cambiar de fecha por la zona horaria. */
function fromIsoDay(s: string) {
  return new Date(`${s}T12:00:00-05:00`);
}

/**
 * P18s · Ver como alumno: elegir grupo y fecha. Abre /docente/vista-alumno con el aula tal como la
 * ve el alumno ese día, sin guardar avance ni entregas.
 */
export function ViewAsStudentDialog({
  open,
  onOpenChange,
  groups,
  initialGroupId,
  initialDay,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: PreviewGroupOption[];
  initialGroupId?: string;
  /** «YYYY-MM-DD» que se está mirando (al reabrir desde la vista previa). */
  initialDay?: string;
}) {
  const router = useRouter();
  const [groupId, setGroupId] = useState(initialGroupId ?? groups[0]?.id ?? "");
  const group = groups.find((g) => g.id === groupId) ?? groups[0];

  const defaultDay = useMemo(() => {
    if (!group) return isoDay(new Date());
    const now = new Date();
    const start = new Date(group.startsAt);
    return isoDay(now < start ? start : now);
  }, [group]);
  const [day, setDay] = useState<string | null>(initialDay ?? null);
  const chosen = day ?? defaultDay;

  const blockHint = useMemo(() => {
    if (!group || group.blockCount === 0) return "";
    const windows = blockWindows({
      label: group.blockLabel,
      count: group.blockCount,
      startsAt: new Date(group.startsAt),
      endsAt: group.endsAt ? new Date(group.endsAt) : null,
    });
    const i = currentBlockIndex(windows, fromIsoDay(chosen));
    const noun = BLOCK_NOUN[group.blockLabel].one.toLowerCase();
    if (i < 0) return " (antes del inicio)";
    if (i >= windows.length) return " (curso terminado)";
    return ` (${noun} ${i + 1})`;
  }, [group, chosen]);

  const openPreview = () => {
    if (!group) return;
    onOpenChange(false);
    router.push(`/docente/vista-alumno?grupo=${group.id}&fecha=${chosen}`);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[rgba(28,28,26,0.32)] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup className="bg-card fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-[var(--radius-lg)] p-7 shadow-[0_24px_64px_rgba(28,28,26,0.24)] transition-[transform,opacity] duration-200 data-[ending-style]:scale-[0.98] data-[starting-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
          <div className="flex items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Dialog.Title className="text-foreground text-[30px] font-light leading-[1.1] tracking-[-0.02em]">
                Ver como alumno
              </Dialog.Title>
              <Dialog.Description className="text-muted-foreground text-[14px] leading-[1.45]">
                Elige qué grupo quieres ver
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Cerrar"
              className="text-foreground hover:bg-accent flex size-10 items-center justify-center rounded-[var(--radius-sm)]"
            >
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>

          {groups.length === 0 ? (
            <p className="text-muted-foreground text-[14px] leading-[1.45]">
              Aún no tienes grupos con fechas. Cuando la organización cree uno para tus cursos,
              podrás ver su aula desde aquí.
            </p>
          ) : (
            <>
              <fieldset className="flex flex-col gap-3">
                <legend className="sr-only">Grupo</legend>
                {groups.map((g) => {
                  const checked = g.id === group?.id;
                  return (
                    <label key={g.id} className="flex cursor-pointer items-start gap-3">
                      <input
                        type="radio"
                        name="grupo"
                        value={g.id}
                        checked={checked}
                        onChange={() => {
                          setGroupId(g.id);
                          setDay(null);
                        }}
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden
                        className={cn(
                          "peer-focus-visible:ring-ring mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border peer-focus-visible:ring-2",
                          checked
                            ? "bg-primary border-primary text-primary-foreground"
                            : "border-input bg-popover",
                        )}
                      >
                        {checked && <Check className="size-3" strokeWidth={3} />}
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-foreground text-[14px] font-medium leading-[1.3]">
                          {g.courseTitle}
                        </span>
                        <span className="text-muted-foreground text-[14px] leading-[1.45]">
                          {g.detail}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </fieldset>

              <div className="flex flex-col gap-2">
                <label htmlFor="vista-fecha" className="text-foreground text-[14px] font-medium">
                  Ver el aula como el día
                </label>
                <div className="bg-popover border-input focus-within:ring-ring relative flex h-11 items-center rounded-[var(--radius-sm)] border px-3 focus-within:ring-2">
                  <span className="text-foreground pointer-events-none text-[15px]">
                    {dayTitle(fromIsoDay(chosen)).replace(/^./, (c) => c.toUpperCase())}
                    {blockHint}
                  </span>
                  <input
                    id="vista-fecha"
                    type="date"
                    value={chosen}
                    onChange={(e) => e.target.value && setDay(e.target.value)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </div>
                <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
                  Cambia la fecha para ver qué bloques se abren más adelante.
                </p>
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <p className="text-muted-foreground min-w-0 flex-1 text-[12px] tracking-[0.01em]">
              No se guarda avance ni entregas.
            </p>
            <Dialog.Close render={<Button variant="secondary" />}>Cancelar</Dialog.Close>
            <Button onClick={openPreview} disabled={!group}>
              Abrir vista previa
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
