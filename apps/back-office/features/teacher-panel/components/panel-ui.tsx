import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Piezas del panel (Figma 07 · Panel docente). Todas usan los tokens de @avala/tokens:
 * - Título Display/XL (48 px light) o Display/L (38 px) en las fichas de curso.
 * - «Grupo»: caja muted con cabecera y una lista blanca dentro (radio 16 → 12).
 * - Tablas: encabezado de 40 px con Caption, filas de ~58 px separadas por borde.
 */

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-muted-foreground text-[14px] leading-[1.45]">{children}</p>;
}

export interface Crumb {
  /** Texto; un hueso mientras carga (skeleton). */
  label: React.ReactNode;
  href?: string;
}

export function Breadcrumb({ items, badge }: { items: Crumb[]; badge?: React.ReactNode }) {
  return (
    <nav aria-label="Ruta" className="flex min-w-0 flex-wrap items-center gap-2 text-[14px]">
      {items.map((c, i) => {
        const last = i === items.length - 1;
        return (
          <span key={i} className="flex min-w-0 items-center gap-2">
            {c.href && !last ? (
              <Link href={c.href} className="text-muted-foreground hover:text-foreground truncate">
                {c.label}
              </Link>
            ) : (
              <span className={cn("truncate", last ? "text-foreground" : "text-muted-foreground")}>
                {c.label}
              </span>
            )}
            {!last && <ChevronRight aria-hidden className="text-muted-foreground size-3.5" />}
          </span>
        );
      })}
      {badge}
    </nav>
  );
}

export function PageTitle({
  children,
  size = "xl",
  actions,
}: {
  children: React.ReactNode;
  size?: "xl" | "l";
  actions?: React.ReactNode;
}) {
  return (
    <div data-sk="page-title" className="flex w-full flex-wrap items-end gap-x-2 gap-y-3">
      <h1
        className={cn(
          "text-foreground min-w-[min(100%,240px)] flex-1 font-light",
          size === "xl"
            ? "text-[36px] leading-[1.05] tracking-[-0.03em] sm:text-[48px]"
            : "text-[30px] leading-[1.08] tracking-[-0.025em] sm:text-[38px]",
        )}
      >
        {children}
      </h1>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export interface TabItem {
  href: string;
  label: string;
  icon?: LucideIcon;
  /** Número, o un hueso mientras carga (skeleton). */
  count?: React.ReactNode;
  active?: boolean;
}

/** Pestañas como enlaces (cada pestaña es una URL): subrayado de 1.5 px en la activa. */
export function LinkTabs({ items, label }: { items: TabItem[]; label: string }) {
  return (
    <nav
      data-sk="tabs"
      aria-label={label}
      className="border-border -mx-1 flex w-[calc(100%+0.5rem)] gap-6 overflow-x-auto border-b px-1"
    >
      {items.map(({ href, label: text, icon: Icon, count, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "-mb-px flex shrink-0 items-center gap-2 border-b-[1.5px] pb-2.5 text-[14px] transition-colors",
            active
              ? "border-foreground text-foreground font-medium leading-[1.3]"
              : "text-muted-foreground hover:text-foreground border-transparent leading-[1.45]",
          )}
        >
          {Icon && <Icon aria-hidden className="size-[15px]" />}
          {text}
          {count != null && (
            <span className="text-muted-foreground text-[12px] font-normal tracking-[0.01em]">
              {count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** «Grupo» de Figma: caja muted con cabecera y contenido blanco. */
export function PanelGroup({
  title,
  aside,
  action,
  children,
  className,
  headerClassName,
}: {
  title: React.ReactNode;
  aside?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  headerClassName?: string;
}) {
  return (
    <section
      data-sk="group"
      className={cn(
        "bg-muted border-border flex w-full flex-col rounded-[var(--radius-lg)] border px-[5px] pb-[5px]",
        className,
      )}
    >
      <header className={cn("flex min-h-[38px] items-center gap-2 px-2.5 py-2.5", headerClassName)}>
        <h2 className="text-foreground min-w-0 flex-1 text-[14px] font-medium leading-[1.3]">
          {title}
        </h2>
        {aside != null && (
          <span className="text-muted-foreground shrink-0 text-[12px] tracking-[0.01em]">
            {aside}
          </span>
        )}
        {action}
      </header>
      {children}
    </section>
  );
}

/** Lista blanca dentro de un PanelGroup. */
export function ListCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "bg-popover border-border w-full overflow-hidden rounded-[var(--radius-md)] border",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Tabla con scroll horizontal en pantallas angostas; las columnas se definen por fila. */
export function DataTable({
  head,
  children,
  minWidth = "min-w-[760px]",
}: {
  head: React.ReactNode;
  children: React.ReactNode;
  minWidth?: string;
}) {
  return (
    <ListCard>
      <div className="overflow-x-auto">
        <div role="table" className={cn("w-full", minWidth)}>
          <div
            role="row"
            className="border-border text-muted-foreground flex h-10 items-center gap-3 border-b px-4 text-[12px] tracking-[0.01em]"
          >
            {head}
          </div>
          <div role="rowgroup" className="divide-border divide-y">
            {children}
          </div>
        </div>
      </div>
    </ListCard>
  );
}

export function Row({
  children,
  className,
  href,
}: {
  children: React.ReactNode;
  className?: string;
  href?: string;
}) {
  const cls = cn("flex min-h-[58px] items-center gap-3 px-4 py-2", className);
  if (href) {
    return (
      <Link role="row" href={href} className={cn(cls, "hover:bg-muted/60 transition-colors")}>
        {children}
      </Link>
    );
  }
  return (
    <div role="row" className={cls}>
      {children}
    </div>
  );
}

export function Cell({
  children,
  className,
  head,
}: {
  children?: React.ReactNode;
  className?: string;
  head?: boolean;
}) {
  return (
    <div
      role={head ? "columnheader" : "cell"}
      className={cn("flex min-w-0 items-center", className)}
    >
      {children}
    </div>
  );
}

export function EmptyRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-muted-foreground px-4 py-8 text-center text-[14px] leading-[1.45]">
      {children}
    </div>
  );
}

/** Nombre y documento enmascarado (Label/M + Mono/S). */
export function PersonCell({
  name,
  sub,
  mono = true,
}: {
  name: string;
  sub: string;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 leading-[1.3]">
      <span className="text-foreground truncate text-[14px] font-medium">{name}</span>
      <span
        className={cn(
          "text-muted-foreground truncate text-[12px]",
          mono ? "font-mono" : "tracking-[0.01em]",
        )}
      >
        {sub}
      </span>
    </div>
  );
}

/** «62 %» + pista de 64 px; verde al 100 %. */
export function ProgressMini({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground w-9 text-[12px] tabular-nums tracking-[0.01em]">
        {v} %
      </span>
      <span
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Avance ${v} %`}
        className="bg-progress-track h-1 w-16 overflow-hidden rounded-full"
      >
        <span
          className={cn(
            "w-(--progress-w) block h-1 rounded-[2px]",
            v >= 100 ? "bg-progress-complete" : "bg-progress",
          )}
          style={{ "--progress-w": `${v}%` }}
        />
      </span>
    </div>
  );
}

/** Chip de filtro o de opción (12 px, píldora). Seleccionado: fondo primario con check. */
export function chipClass(selected: boolean) {
  return cn(
    "inline-flex h-[26px] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium leading-[1.3] tracking-[0.01em] transition-colors",
    selected
      ? "bg-primary text-primary-foreground"
      : "bg-popover border-border text-foreground hover:bg-accent border",
  );
}

/** Tarjeta de resumen (P1d): cabecera + valor Display/L + pie. */
export function StatCard({
  title,
  value,
  foot,
  href,
}: {
  title: string;
  value: React.ReactNode;
  foot: string;
  href?: string;
}) {
  const body = (
    <div className="bg-popover border-border flex flex-col gap-1 rounded-[var(--radius-md)] border p-4">
      <span className="text-foreground text-[38px] font-light leading-[1.08] tracking-[-0.025em]">
        {value}
      </span>
      <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">{foot}</span>
    </div>
  );
  return (
    <PanelGroup title={title} className="min-w-0 flex-1">
      {href ? (
        <Link
          href={href}
          className="rounded-[var(--radius-md)] transition-opacity hover:opacity-90"
        >
          {body}
        </Link>
      ) : (
        body
      )}
    </PanelGroup>
  );
}
