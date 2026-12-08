"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Piezas del flujo de acceso, traducidas a Tailwind desde docs/propuestas/ingresar.html.
 * Colores y radios salen de los tokens de globals.css (dirección D).
 */

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/** Contenedor de cada vista: entra con un leve ascenso y enfoca su título. */
export function AuthView({
  title,
  lead,
  children,
  top,
}: {
  title: string;
  lead?: React.ReactNode;
  children?: React.ReactNode;
  top?: React.ReactNode;
}) {
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const id = React.useId();

  React.useEffect(() => {
    // Al cambiar de vista, el foco va al título para lectores de pantalla y teclado.
    if (document.activeElement && document.activeElement !== document.body) {
      headingRef.current?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <section aria-labelledby={id} className="animate-auth-view">
      {top}
      <h1
        id={id}
        ref={headingRef}
        tabIndex={-1}
        className="text-foreground m-0 text-balance text-[clamp(34px,4vw,44px)] font-medium leading-[1.05] tracking-[-0.04em] outline-none"
      >
        {title}
      </h1>
      {lead && (
        <p className="text-muted-foreground [&_b]:text-foreground mt-3 max-w-[36ch] text-pretty text-[17px] leading-[1.5] [&_b]:font-medium">
          {lead}
        </p>
      )}
      {children}
    </section>
  );
}

export function BackLink({
  onClick,
  href,
  children,
}: {
  onClick?: () => void;
  href?: string;
  children: React.ReactNode;
}) {
  const cls =
    "group mb-7 inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[14px] text-muted-foreground no-underline transition-colors hover:text-foreground";
  const icon = (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-3.5 transition-transform duration-[250ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:-translate-x-[3px]"
      {...STROKE}
    >
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
  if (href) {
    return (
      <Link href={href} className={cls}>
        {icon}
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {icon}
      {children}
    </button>
  );
}

export function AuthForm({
  onSubmit,
  children,
}: {
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <form noValidate onSubmit={onSubmit} className="mt-8 grid gap-[18px]">
      {children}
    </form>
  );
}

const inputCls =
  "h-[50px] w-full rounded-[var(--radius-md)] border bg-popover px-3.5 text-[16px] text-foreground transition-[border-color,box-shadow] duration-200 placeholder:text-disabled-foreground focus:border-foreground focus:shadow-[0_0_0_4px_rgba(28,28,26,0.08)] focus:outline-none";

export function Field({
  id,
  label,
  error,
  aside,
  children,
}: {
  id: string;
  label: string;
  /** Texto del error; si existe, el campo se marca como inválido. */
  error?: string | null;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-[7px]">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-foreground text-[14px] font-medium">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {error && (
        <span id={`${id}-err`} className="text-danger-foreground text-[13px]">
          {error}
        </span>
      )}
    </div>
  );
}

export const TextInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }
>(function TextInput({ invalid, className, id, ...props }, ref) {
  return (
    <input
      ref={ref}
      id={id}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? `${id}-err` : props["aria-describedby"]}
      className={cn(inputCls, invalid ? "border-danger" : "border-input", className)}
      {...props}
    />
  );
});

/** Campo de contraseña con «Mostrar» y aviso de mayúsculas activadas. */
export function PasswordInput({
  id,
  value,
  onChange,
  invalid,
  autoComplete,
  describedBy,
  showCaps = false,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  autoComplete: string;
  describedBy?: string;
  showCaps?: boolean;
}) {
  const [visible, setVisible] = React.useState(false);
  const [caps, setCaps] = React.useState(false);
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (showCaps) setCaps(e.getModifierState?.("CapsLock") ?? false);
  };
  return (
    <>
      <div className="relative flex items-center">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKey}
          onKeyUp={onKey}
          onBlur={() => setCaps(false)}
          aria-invalid={invalid || undefined}
          aria-describedby={
            [invalid ? `${id}-err` : null, describedBy].filter(Boolean).join(" ") || undefined
          }
          className={cn(inputCls, "pr-[84px]", invalid ? "border-danger" : "border-input")}
        />
        <button
          type="button"
          aria-controls={id}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          className="text-foreground/80 hover:bg-muted absolute right-1.5 h-[38px] cursor-pointer rounded-[var(--radius-sm)] border-0 bg-transparent px-3 text-[13px] font-medium"
        >
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      {showCaps && caps && (
        <span className="text-warning-foreground flex items-center gap-1.5 text-[13px]">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3.5" {...STROKE}>
            <path d="m12 4 7 8h-4v4H9v-4H5z" />
            <path d="M9 20h6" />
          </svg>
          Mayúsculas activadas
        </span>
      )}
    </>
  );
}

export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="text-foreground/80 flex cursor-pointer select-none items-center gap-2.5 text-[14px]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-foreground m-0 size-[18px]"
      />
      {children}
    </label>
  );
}

export function SubmitButton({
  loading,
  children,
  type = "submit",
  onClick,
  className,
}: {
  loading?: boolean;
  children: React.ReactNode;
  type?: "submit" | "button";
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={loading}
      aria-busy={loading || undefined}
      className={cn(
        "bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-transparent px-[22px] text-[16px] font-medium transition-[background-color,transform,opacity] duration-200 active:scale-[0.97] disabled:cursor-default disabled:opacity-50",
        className,
      )}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="border-primary-foreground/35 border-t-primary-foreground size-4 animate-spin rounded-full border-2"
        />
      )}
      {children}
    </button>
  );
}

/** Aviso dentro del formulario. Tiembla al aparecer, como en el prototipo. */
export function AuthAlert({
  tone = "danger",
  children,
}: {
  tone?: "danger" | "warning";
  children: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "animate-auth-shake grid grid-cols-[20px_minmax(0,1fr)] gap-2.5 rounded-[var(--radius-md)] px-3.5 py-3 text-[14px] leading-[1.4] [&_b]:font-medium",
        tone === "danger"
          ? "bg-danger-subtle text-danger-foreground"
          : "bg-warning-subtle text-warning-foreground",
      )}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-px size-[18px]" {...STROKE}>
        {tone === "danger" ? (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v5M12 16h.01" />
          </>
        ) : (
          <>
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </>
        )}
      </svg>
      <span>{children}</span>
    </div>
  );
}

export function TextButton({
  onClick,
  disabled,
  children,
}: {
  onClick?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="text-link disabled:text-muted-foreground cursor-pointer border-0 bg-transparent p-0 font-[inherit] no-underline hover:underline disabled:cursor-default disabled:no-underline"
    >
      {children}
    </button>
  );
}

/** Ícono grande sobre el título: correo, listo o reloj de enlace vencido. */
export function BadgeIcon({ kind }: { kind: "mail" | "ok" | "expired" }) {
  if (kind === "ok") {
    return (
      <div
        aria-hidden="true"
        className="bg-success mb-7 grid size-14 place-items-center rounded-full"
      >
        <svg viewBox="0 0 24 24" className="size-[26px] text-white" {...STROKE} strokeWidth={2.6}>
          <path
            d="m5 12 5 5 9-10"
            strokeDasharray={24}
            strokeDashoffset={24}
            className="animate-auth-draw"
          />
        </svg>
      </div>
    );
  }
  if (kind === "expired") {
    return (
      <div
        aria-hidden="true"
        className="bg-warning-subtle mb-7 grid size-14 place-items-center rounded-[var(--radius-lg)]"
      >
        <svg
          viewBox="0 0 24 24"
          className="text-warning-foreground size-[26px]"
          {...STROKE}
          strokeWidth={1.7}
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      </div>
    );
  }
  return (
    <div
      aria-hidden="true"
      className="bg-muted mb-7 grid size-14 place-items-center rounded-[var(--radius-lg)]"
    >
      <svg
        viewBox="0 0 24 24"
        className="text-foreground size-[26px]"
        {...STROKE}
        strokeWidth={1.7}
      >
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <path d="m4 7 8 6 8-6" className="animate-auth-flap origin-[50%_30%]" />
      </svg>
    </div>
  );
}

/** Pie con borde superior (alternativas debajo del formulario). */
export function AuthAlt({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-border text-muted-foreground [&_a]:text-link mt-7 grid gap-2.5 border-t pt-6 text-[15px] [&_a]:font-medium [&_a]:no-underline hover:[&_a]:underline">
      {children}
    </div>
  );
}

export function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export { STROKE };
