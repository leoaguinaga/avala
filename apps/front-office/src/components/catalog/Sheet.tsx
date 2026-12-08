import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type ReactNode,
} from "react";
import { cx } from "class-variance-authority";

export interface SheetHandle {
  open: () => void;
  close: () => void;
}

/**
 * <dialog> modal lateral (abajo en móvil) con salida animada: `data-closing` + animationend.
 * Cierra con Escape y clic en el fondo, y devuelve el foco a quien lo abrió.
 */
/** filters: hoja de filtros de /cursos · enroll: matrícula en la página de curso (más ancha). */
const VARIANT = {
  filters:
    "w-[min(420px,100vw)] backdrop:bg-[rgba(16,18,24,.28)] max-[620px]:inset-x-0 max-[620px]:top-auto max-[620px]:bottom-0 max-[620px]:h-auto max-[620px]:max-h-[88dvh] max-[620px]:w-screen max-[620px]:rounded-t-3xl max-[620px]:open:animate-sheet-up max-[620px]:data-closing:animate-sheet-down",
  enroll:
    "w-[min(480px,100vw)] overflow-hidden backdrop:bg-[rgba(16,18,24,.32)] backdrop:backdrop-blur-[2px] max-[560px]:inset-x-0 max-[560px]:top-auto max-[560px]:bottom-0 max-[560px]:h-auto max-[560px]:max-h-[92dvh] max-[560px]:w-screen max-[560px]:rounded-t-3xl max-[560px]:shadow-[0_-20px_60px_-20px_rgba(16,24,40,.35)] max-[560px]:open:animate-sheet-up max-[560px]:data-closing:animate-sheet-down",
};

export const Sheet = forwardRef<
  SheetHandle,
  {
    labelledBy?: string;
    children: ReactNode;
    variant?: keyof typeof VARIANT;
    onOpen?: () => void;
  }
>(function Sheet({ labelledBy, children, variant = "filters", onOpen }, ref) {
  const d = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    const el = d.current;
    if (!el?.open) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return el.close();
    el.setAttribute("data-closing", "");
    el.addEventListener(
      "animationend",
      () => {
        el.removeAttribute("data-closing");
        el.close();
      },
      { once: true },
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
    const onClick = (e: MouseEvent) => e.target === el && close();
    const onClosed = () => opener.current?.focus();
    el.addEventListener("cancel", onCancel);
    el.addEventListener("click", onClick);
    el.addEventListener("close", onClosed);
    return () => {
      el.removeEventListener("cancel", onCancel);
      el.removeEventListener("click", onClick);
      el.removeEventListener("close", onClosed);
    };
  }, [close]);

  return (
    <dialog
      ref={d}
      aria-labelledby={labelledBy}
      className={cx(
        "text-ink not-open:hidden open:animate-sheet-in backdrop:animate-fade data-closing:animate-sheet-out data-closing:backdrop:animate-fade-out fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none max-w-none flex-col border-0 bg-white p-0 shadow-[-30px_0_80px_-30px_rgba(16,24,40,.35)] open:flex",
        VARIANT[variant],
      )}
    >
      {children}
    </dialog>
  );
});
