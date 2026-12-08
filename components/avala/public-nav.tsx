"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { AvalaLogo } from "./avala-logo";
import { OrgMark } from "./org-mark";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface PublicNavLink {
  label: string;
  href: string;
}

export interface PublicNavAction {
  label: string;
  href: string;
  variant?: "primary" | "secondary";
}

interface PublicNavProps {
  brand?:
    | { type: "avala"; href?: string }
    | {
        type: "org";
        name: string;
        accentColor: string;
        initials?: string | null;
        logoUrl?: string | null;
        href: string;
      };
  links: PublicNavLink[];
  actions: PublicNavAction[];
  className?: string;
}

export function PublicNav({
  brand = { type: "avala", href: "/" },
  links,
  actions,
  className,
}: PublicNavProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full border-b border-border public-nav-translucent",
        className
      )}
    >
      <div className="mx-auto flex h-[76px] md:h-[81px] w-full max-w-[1440px] items-center justify-between gap-4 px-5 md:px-[56px]">
        {/* Marca */}
        <div className="shrink-0">
          {brand.type === "avala" ? (
            <AvalaLogo href={brand.href ?? "/"} />
          ) : (
            <Link
              href={brand.href}
              className="inline-flex items-center gap-2 rounded-[var(--radius-xs)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <OrgMark
                name={brand.name}
                accentColor={brand.accentColor}
                initials={brand.initials}
                logoUrl={brand.logoUrl}
                size="nav"
              />
              <span className="text-[17px] font-medium leading-[1.3] tracking-[-0.005em] text-foreground whitespace-nowrap">
                {brand.name}
              </span>
            </Link>
          )}
        </div>

        {/* Enlaces desktop */}
        {links.length > 0 && (
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex flex-1 items-center justify-center gap-6 text-[14px] leading-[1.45] text-muted-foreground"
          >
            {links.map((link) => (
              <Link
                key={`${link.href}-${link.label}`}
                href={link.href}
                className="transition-colors hover:text-foreground whitespace-nowrap"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        )}

        {/* Acciones desktop */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {actions.map((action) => (
            <Link
              key={`${action.href}-${action.label}`}
              href={action.href}
              className={buttonVariants({
                variant: action.variant === "primary" ? "default" : "secondary",
              })}
            >
              {action.label}
            </Link>
          ))}
        </div>

        {/* Acciones compactas + botón mobile */}
        <div className="flex md:hidden items-center gap-2">
          {actions.slice(-1).map((action) => (
            <Link
              key={`mobile-${action.href}-${action.label}`}
              href={action.href}
              className={buttonVariants({
                variant: action.variant === "primary" ? "default" : "secondary",
                size: "sm",
              })}
            >
              {action.label}
            </Link>
          ))}
          {links.length > 0 && (
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              aria-expanded={open}
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
              className="inline-flex size-10 items-center justify-center rounded-[var(--radius-sm)] border border-input bg-secondary text-foreground hover:bg-accent"
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Menú mobile */}
      {open && links.length > 0 && (
        <div className="md:hidden border-t border-border bg-card px-5 py-4 space-y-3">
          <nav aria-label="Menú móvil" className="flex flex-col gap-2">
            {links.map((link) => (
              <Link
                key={`m-${link.href}-${link.label}`}
                href={link.href}
                onClick={() => setOpen(false)}
                className="py-2 text-[15px] text-foreground hover:text-link"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          {actions.length > 1 && (
            <div className="pt-2 border-t border-border flex flex-col gap-2">
              {actions.map((action) => (
                <Link
                  key={`m-act-${action.href}-${action.label}`}
                  href={action.href}
                  onClick={() => setOpen(false)}
                  className={buttonVariants({
                    variant: action.variant === "primary" ? "default" : "secondary",
                    className: "w-full",
                  })}
                >
                  {action.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
