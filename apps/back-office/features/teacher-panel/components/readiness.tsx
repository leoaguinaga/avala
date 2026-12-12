"use client";

import Link from "next/link";
import { ChevronRight, Circle, CircleCheck } from "lucide-react";
import { InlineBone, TextBone, widthAt } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ReadinessItem } from "@/lib/course-readiness";
import { PanelGroup } from "./panel-ui";

/** «Para publicar» (P3, P3i, P3c): lo que falta para que la organización publique el curso. */
export function Readiness({
  items,
  note = NOTE,
  className,
}: {
  items: ReadinessItem[];
  note?: string | null;
  className?: string;
}) {
  const done = items.filter((i) => i.done).length;
  return (
    <PanelGroup
      title="Para publicar"
      aside={`${done} de ${items.length} listos`}
      className={cn("xl:sticky xl:top-4 xl:w-[296px] xl:shrink-0", className)}
    >
      <div className="bg-popover border-border divide-border flex flex-col divide-y rounded-[var(--radius-md)] border">
        {items.map((item) => {
          const body = (
            <>
              {item.done ? (
                <CircleCheck aria-hidden className="text-success size-4 shrink-0" />
              ) : (
                <Circle aria-hidden className="text-muted-foreground size-4 shrink-0" />
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                <span
                  className={cn(
                    "text-[14px]",
                    item.done ? "text-muted-foreground" : "text-foreground",
                  )}
                >
                  {item.label}
                </span>
                {!item.done && item.hint && (
                  <span className="text-warning-foreground text-[12px] tracking-[0.01em]">
                    {item.hint}
                  </span>
                )}
              </span>
              {item.href && !item.done && (
                <ChevronRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
              )}
            </>
          );
          return item.href && !item.done ? (
            <Link
              key={item.key}
              href={item.href}
              className="hover:bg-muted/60 flex items-center gap-3 px-3 py-2.5 transition-colors"
            >
              {body}
            </Link>
          ) : (
            <div key={item.key} className="flex items-center gap-3 px-3 py-2.5">
              {body}
            </div>
          );
        })}
      </div>
      {note && (
        <p className="text-muted-foreground px-2.5 pb-1.5 pt-2.5 text-[12px] leading-[1.4] tracking-[0.01em]">
          {note}
        </p>
      )}
    </PanelGroup>
  );
}

const NOTE = "La organización publica el curso cuando todo esté listo.";

/** Skeleton 1:1 de «Para publicar»: seis condiciones, sin saber cuáles están listas. */
export function ReadinessBones({
  note = NOTE,
  className,
}: {
  note?: string | null;
  className?: string;
}) {
  return (
    <PanelGroup
      title="Para publicar"
      aside={<InlineBone w="5.5em" />}
      className={cn("xl:sticky xl:top-4 xl:w-[296px] xl:shrink-0", className)}
    >
      <div className="bg-popover border-border divide-border flex flex-col divide-y rounded-[var(--radius-md)] border">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-3 py-2.5">
            <Circle aria-hidden className="text-muted-foreground size-4 shrink-0" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
              <TextBone className="text-[14px]" w={widthAt(i, 1)} />
            </span>
          </div>
        ))}
      </div>
      {note && (
        <p className="text-muted-foreground px-2.5 pb-1.5 pt-2.5 text-[12px] leading-[1.4] tracking-[0.01em]">
          {note}
        </p>
      )}
    </PanelGroup>
  );
}
