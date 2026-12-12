"use client";

import { Menu } from "@base-ui/react/menu";
import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface RowMenuItem {
  label: string;
  onSelect?: () => void;
  href?: string;
  /** Abre `href` en otra pestaña sin pasar por el router (PDF, rutas de API). */
  external?: boolean;
  danger?: boolean;
  disabled?: boolean;
}

/** Botón de icono «…» (40×40, Figma «Botón de icono») con su menú de acciones. */
export function RowMenu({
  label,
  items,
  size = "md",
}: {
  label: string;
  items: RowMenuItem[];
  size?: "md" | "sm";
}) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={label}
        title={label}
        className={cn(
          "text-foreground hover:bg-accent data-[popup-open]:bg-accent focus-visible:ring-ring flex shrink-0 items-center justify-center rounded-[var(--radius-sm)] transition-colors focus-visible:outline-none focus-visible:ring-2",
          size === "md" ? "size-10" : "size-7 rounded-[8px]",
        )}
      >
        <MoreHorizontal aria-hidden className={size === "md" ? "size-5" : "size-4"} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={4} align="end" className="z-50">
          <Menu.Popup className="bg-popover border-border min-w-[200px] origin-[var(--transform-origin)] rounded-[var(--radius-md)] border p-1 shadow-[0_8px_24px_rgba(28,28,26,0.12)] transition-[transform,opacity] duration-150 data-[ending-style]:scale-95 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            {items.map((item) =>
              item.href ? (
                <Menu.LinkItem
                  key={item.label}
                  render={
                    item.external ? (
                      <a href={item.href} target="_blank" rel="noreferrer" />
                    ) : (
                      <Link href={item.href} />
                    )
                  }
                  className="text-foreground data-[highlighted]:bg-muted flex h-9 cursor-pointer items-center rounded-[var(--radius-sm)] px-3 text-[14px] outline-none"
                >
                  {item.label}
                </Menu.LinkItem>
              ) : (
                <Menu.Item
                  key={item.label}
                  disabled={item.disabled}
                  onClick={item.onSelect}
                  className={cn(
                    "data-[highlighted]:bg-muted flex h-9 cursor-pointer items-center rounded-[var(--radius-sm)] px-3 text-[14px] outline-none data-[disabled]:cursor-default data-[disabled]:opacity-50",
                    item.danger ? "text-danger" : "text-foreground",
                  )}
                >
                  {item.label}
                </Menu.Item>
              ),
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
