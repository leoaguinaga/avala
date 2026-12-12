"use client";

import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Piezas de diálogo del panel (Figma 07): modal centrado y hoja lateral derecha. */

export const CENTER_POPUP =
  "bg-card fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-[var(--radius-lg)] p-7 shadow-[0_24px_64px_rgba(28,28,26,0.24)] transition-[transform,opacity] duration-200 data-[ending-style]:scale-[0.98] data-[starting-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0";

export const SHEET_POPUP =
  "bg-card fixed inset-y-2 right-2 z-50 flex w-[calc(100%-1rem)] max-w-[500px] flex-col gap-5 overflow-y-auto rounded-[var(--radius-lg)] p-7 shadow-[0_24px_64px_rgba(28,28,26,0.24)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-[ending-style]:translate-x-8 data-[starting-style]:translate-x-8 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 sm:inset-y-4 sm:right-4";

export function Backdrop() {
  return (
    <Dialog.Backdrop className="fixed inset-0 z-50 bg-[rgba(28,28,26,0.32)] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
  );
}

export function DialogHead({
  title,
  description,
  mono,
}: {
  title: string;
  description?: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Dialog.Title
          className={cn(
            "text-foreground font-light leading-[1.1] tracking-[-0.02em]",
            mono ? "text-[28px]" : "text-[30px]",
          )}
        >
          {title}
        </Dialog.Title>
        {description != null && (
          <Dialog.Description className="text-muted-foreground text-[14px] leading-[1.45]">
            {description}
          </Dialog.Description>
        )}
      </div>
      <Dialog.Close
        aria-label="Cerrar"
        className="text-foreground hover:bg-accent flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)]"
      >
        <X aria-hidden className="size-5" />
      </Dialog.Close>
    </div>
  );
}

/** Campo de formulario: etiqueta Label/S + control + ayuda opcional. */
export function Field({
  label,
  hint,
  children,
  className,
  htmlFor,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-foreground text-[14px] font-medium leading-[1.3]">
        {label}
      </label>
      {children}
      {hint != null && (
        <p className="text-muted-foreground text-[12px] leading-[1.4] tracking-[0.01em]">{hint}</p>
      )}
    </div>
  );
}

/** Clase de input/select de 44 px (Figma «Campo»). */
export const INPUT =
  "bg-popover border-input text-foreground placeholder:text-muted-foreground focus-visible:ring-ring h-11 w-full min-w-0 rounded-[var(--radius-sm)] border px-3 text-[15px] outline-none focus-visible:ring-2 disabled:opacity-60";
