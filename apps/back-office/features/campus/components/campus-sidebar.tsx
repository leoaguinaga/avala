"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Headphones } from "lucide-react";
import { useCampusRole } from "../context/campus-role-context";
import { CAMPUS_NAV_ITEMS } from "../constants";
import { CampusUserBadge } from "./campus-user-badge";
import { cn } from "@/lib/utils";

export function CampusSidebar() {
  const pathname = usePathname();
  const { role } = useCampusRole();

  // Filter items matching the active role
  const navItems = CAMPUS_NAV_ITEMS.filter((item) => item.roles.includes(role));

  const isLinkActive = (href: string) => {
    if (href === "/aula") {
      return pathname === "/aula" || pathname === "/aula/";
    }
    return pathname.startsWith(href);
  };

  return (
    <aside className="w-55 fixed inset-y-0 left-0 z-30 hidden select-none flex-col justify-between bg-white lg:flex dark:border-stone-800 dark:bg-stone-900">
      {/* Top: Brand Header & Navigation */}
      <div className="flex flex-col">
        {/* Navigation Items */}
        <nav className="space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isLinkActive(item.href);

            return (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors",
                  active
                    ? "shadow-2xs border border-orange-200/80 bg-orange-50 font-bold text-[#FD761A] dark:border-orange-900/60 dark:bg-orange-950/40"
                    : "font-semibold text-stone-600 hover:bg-stone-100/70 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/60 dark:hover:text-white",
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Icon
                    className={cn(
                      "h-5 w-5 shrink-0",
                      active ? "text-[#FD761A]" : "text-stone-400 dark:text-stone-500",
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {item.badgeVariant === "pulse" && (
                    <span
                      className="inline-flex h-2 w-2 animate-pulse items-center justify-center rounded-full bg-[#FD761A]"
                      title="Sesión hoy"
                    />
                  )}

                  {item.badge && item.badgeVariant !== "pulse" && (
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[11px] font-bold",
                        item.badgeVariant === "warning"
                          ? "border border-orange-200 bg-orange-100 text-[#FD761A] dark:border-orange-900/60 dark:bg-orange-950/80"
                          : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400",
                      )}
                    >
                      {item.badge}
                    </span>
                  )}

                  {active && !item.badge && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FD761A]" />
                  )}
                </div>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom: Help Desk & User Profile Badge */}
      <div>
        <div className="border-t border-stone-200 px-4 py-3 dark:border-stone-800">
          <Link
            href="/aula/mesa-de-ayuda"
            className="flex items-center gap-3 rounded-lg px-3 pt-1.5 text-sm font-semibold transition-colors"
          >
            <Headphones className="size-5 shrink-0 text-stone-400" />
            <span>Mesa de Ayuda</span>
          </Link>
        </div>

        <div className="p-3 pt-1.5">
          <CampusUserBadge />
        </div>
      </div>
    </aside>
  );
}
