"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from "react";

export interface SheetHandle {
  open: () => void;
  close: () => void;
}

/**
 * <dialog> modal con salida animada (`.closing` + animationend), como en los prototipos.
 * Cierra con Escape, clic en el fondo y devuelve el foco a quien lo abrió.
 */
export const Sheet = forwardRef<
  SheetHandle,
  { className?: string; labelledBy?: string; children: React.ReactNode; onOpen?: () => void; onClose?: () => void }
>(function Sheet({ className = "sheet", labelledBy, children, onOpen, onClose }, ref) {
  const d = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    const el = d.current;
    if (!el?.open) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.close();
      return;
    }
    el.classList.add("closing");
    el.addEventListener(
      "animationend",
      () => {
        el.classList.remove("closing");
        el.close();
      },
      { once: true }
    );
  }, []);

  useImperativeHandle(ref, () => ({
    open: () => {
      opener.current = document.activeElement as HTMLElement | null;
      onOpen?.();
      d.current?.showModal();
    },
    close,
  }));

  useEffect(() => {
    const el = d.current!;
    const onCancel = (e: Event) => {
      e.preventDefault();
      close();
    };
    const onClick = (e: MouseEvent) => {
      if (e.target === el) close();
    };
    const onClosed = () => {
      onClose?.();
      opener.current?.focus();
    };
    el.addEventListener("cancel", onCancel);
    el.addEventListener("click", onClick);
    el.addEventListener("close", onClosed);
    return () => {
      el.removeEventListener("cancel", onCancel);
      el.removeEventListener("click", onClick);
      el.removeEventListener("close", onClosed);
    };
  }, [close, onClose]);

  return (
    <dialog className={className} ref={d} aria-labelledby={labelledBy}>
      {children}
    </dialog>
  );
});
