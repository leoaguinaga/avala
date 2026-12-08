"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Settings, LogOut } from "lucide-react";
import { useCampusRole } from "../context/campus-role-context";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { sanitizeMediaUrl } from "@/lib/image-utils";

export function CampusUserBadge() {
  const { user, role } = useCampusRole();
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();

  const handleSignOut = async () => {
    try {
      await signOut();
      router.push("/ingresar");
      router.refresh();
    } catch (err) {
      console.error("Error al cerrar sesión:", err);
      router.push("/ingresar");
    }
  };

  return (
    <div className="relative">
      {/* Dropdown Menu popover */}
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
          <div className="absolute bottom-full left-0 right-0 z-50 mb-2 space-y-1 rounded-xl border border-stone-200 bg-white p-2 text-xs shadow-lg dark:border-stone-800 dark:bg-stone-900">
            <div className="border-b border-stone-100 px-2 py-1.5 dark:border-stone-800">
              <p className="truncate font-bold text-stone-900 dark:text-white">{user.name}</p>
              <p className="truncate text-[11px] text-stone-500">{user.email}</p>
            </div>

            <Link
              href="/aula/perfil"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <Settings className="h-3.5 w-3.5 text-stone-400" />
              <span>Ajustes de cuenta</span>
            </Link>

            <div className="border-t border-stone-100 pt-1 dark:border-stone-800">
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Main Profile Card in Sidebar Footer */}
      <div
        className="shadow-2xs flex cursor-pointer select-none items-center justify-between rounded-xl border border-stone-200 bg-white p-2.5 dark:border-stone-800 dark:bg-stone-900"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-expanded={menuOpen}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="w-8.5 h-8.5 relative shrink-0 overflow-hidden rounded-full bg-stone-100 ring-1 ring-stone-200 dark:ring-stone-700">
            {user.avatar ? (
              <Image
                src={sanitizeMediaUrl(user.avatar, "/images/avatars/default.svg")}
                alt={`Foto de perfil de ${user.name}`}
                fill
                sizes="34px"
                className="object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-bold text-stone-600">
                {user.name?.charAt(0) || "U"}
              </div>
            )}
            <span
              className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-stone-900"
              title="En línea"
            />
          </div>

          <div className="flex min-w-0 flex-col">
            <span className="truncate text-xs font-bold leading-tight text-stone-900 dark:text-white">
              {user.name}
            </span>
            <span
              className={cn(
                "mt-0.5 truncate text-[10px] font-semibold",
                role === "student" ? "text-stone-500 dark:text-stone-400" : "text-[#FD761A]",
              )}
            >
              {user.roleLabel}
            </span>
          </div>
        </div>

        <div className="rounded-lg p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200">
          <Settings className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}
