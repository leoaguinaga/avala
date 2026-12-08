"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, Shield, Headphones } from "lucide-react";
import { useCampusRole } from "../context/campus-role-context";
import { CAMPUS_NAV_ITEMS } from "../constants";
import { CampusUserBadge } from "./campus-user-badge";
import { cn } from "@/lib/utils";

export function CampusMobileDrawer() {
  const pathname = usePathname();
  const { role, mobileNavOpen, setMobileNavOpen } = useCampusRole();

  if (!mobileNavOpen) return null;

  const navItems = CAMPUS_NAV_ITEMS.filter((item) => item.roles.includes(role));

  const isLinkActive = (href: string) => {
    if (href === "/aula") {
      return pathname === "/aula" || pathname === "/aula/";
    }
    return pathname.startsWith(href);
  };

  const closeDrawer = () => setMobileNavOpen(false);

  return (
    <div className="fixed inset-0 z-50 flex lg:hidden">
      {/* Backdrop */}
      <div
        className="backdrop-blur-xs fixed inset-0 bg-black/40 transition-opacity"
        onClick={closeDrawer}
      />

      {/* Drawer Container */}
      <div className="relative z-50 flex h-full w-72 max-w-[85vw] flex-col justify-between border-r border-stone-200 bg-white shadow-2xl dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-col">
          {/* Header */}
          <div className="flex h-16 items-center justify-between border-b border-stone-200 px-4 dark:border-stone-800">
            <Link href="/aula" onClick={closeDrawer} className="flex items-center gap-2.5">
              <div className="shadow-xs relative flex size-6 shrink-0 items-center justify-center rounded bg-gradient-to-br from-[#FD761A] to-[#E05D04] text-white">
                <Shield className="size-3.5" />
              </div>
              <div className="flex flex-col">
                <span className="text-base font-bold leading-none tracking-tight text-stone-900 dark:text-white">
                  Certifox
                </span>
                <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FD761A]">
                  {role === "student" ? "Aula Virtual" : "Portal Docente"}
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={closeDrawer}
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-white"
              aria-label="Cerrar menú"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Nav items */}
          <nav className="max-h-[calc(100vh-180px)] space-y-1 overflow-y-auto p-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isLinkActive(item.href);

              return (
                <Link
                  key={`mobile-${item.href}-${item.label}`}
                  href={item.href}
                  onClick={closeDrawer}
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
                      <span className="inline-flex h-2 w-2 animate-pulse items-center justify-center rounded-full bg-[#FD761A]" />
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
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer */}
        <div>
          <div className="border-t border-stone-200 px-4 py-2.5 dark:border-stone-800">
            <Link
              href="/aula/mesa-de-ayuda"
              onClick={closeDrawer}
              className="flex items-center gap-2 text-xs font-semibold text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white"
            >
              <Headphones className="h-4 w-4 text-stone-400" />
              <span>Mesa de Ayuda</span>
            </Link>
          </div>
          <div className="border-t border-stone-200 bg-stone-50/60 p-3 dark:border-stone-800 dark:bg-stone-900/60">
            <CampusUserBadge />
          </div>
        </div>
      </div>
    </div>
  );
}
