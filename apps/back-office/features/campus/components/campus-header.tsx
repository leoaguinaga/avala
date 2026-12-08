"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, Search, Bell, Video, CheckCircle2 } from "lucide-react";
import { useCampusRole } from "../context/campus-role-context";

export function CampusHeader() {
  const { role, user, toggleMobileNav } = useCampusRole();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between bg-white/95 px-4 backdrop-blur-md transition-colors sm:px-6 lg:px-8 dark:border-stone-800 dark:bg-stone-900/95">
      {/* Left: Mobile Menu Trigger & Section Title */}
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <button
          type="button"
          onClick={toggleMobileNav}
          className="rounded-lg p-2 text-stone-700 transition-colors hover:bg-stone-100 lg:hidden dark:text-stone-300 dark:hover:bg-stone-800"
          aria-label="Abrir menú lateral"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold text-stone-500 dark:text-stone-400">
          <span className="hidden truncate text-sm font-medium text-stone-900 sm:inline sm:text-base dark:text-white">
            Campus
          </span>
          <span className="hidden text-stone-300 sm:inline dark:text-stone-700">/</span>
          <h1 className="truncate text-sm font-bold text-stone-900 sm:text-base dark:text-white">
            {role === "student" ? "Mi Panel de Aprendizaje" : "Panel de Gestión Docente"}
          </h1>
        </div>
      </div>

      {/* Right: Search, Streak, Notifications & Quick Actions */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Search Bar */}
        <div className="relative hidden w-56 md:block lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              role === "student"
                ? "Buscar cursos, módulos o temas..."
                : "Buscar alumnos, cohortes o tareas..."
            }
            className="shadow-2xs h-9 w-full rounded-lg border border-stone-200 bg-stone-50 pl-9 pr-9 text-xs text-stone-900 transition-all placeholder:text-stone-400 focus:border-[#FD761A] focus:outline-none focus:ring-1 focus:ring-[#FD761A] dark:border-stone-700 dark:bg-stone-800/80 dark:text-white"
          />
          <kbd className="shadow-2xs absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-stone-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-stone-400 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-500">
            ⌘K
          </kbd>
        </div>

        {/* Student Streak Badge: Will be use on the next sprint */}
        {/* {role === "student" && user.streakDays && (
          <div
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-orange-50 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-900/60 text-[#FD761A] rounded-lg text-xs font-bold shadow-2xs select-none"
            title={`Racha activa de ${user.streakDays} días consecutivos de estudio`}
          >
            <Flame className="w-4 h-4 fill-[#FD761A]" />
            <span>{user.streakDays} días</span>
          </div>
        )} */}

        {/* Teacher Pending Reviews Badge */}
        {role === "teacher" && user.pendingReviewsCount && (
          <Link
            href="/aula/tareas"
            className="shadow-2xs flex select-none items-center gap-1.5 rounded-lg border border-orange-200/80 bg-orange-50 px-2.5 py-1.5 text-xs font-bold text-[#FD761A] transition-colors hover:bg-orange-100 dark:border-orange-900/60 dark:bg-orange-950/40"
            title={`${user.pendingReviewsCount} entregas pendientes de calificación`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{user.pendingReviewsCount} por calificar</span>
          </Link>
        )}

        {/* Notifications Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            aria-expanded={notificationsOpen}
            aria-label="Ver notificaciones"
            className="relative cursor-pointer rounded-lg p-2 text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-white"
          >
            <Bell className="w-4.5 h-4.5" />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#FD761A] ring-2 ring-white dark:ring-stone-900" />
          </button>

          {notificationsOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setNotificationsOpen(false)} />
              <div className="sm:w-88 absolute right-0 z-40 mt-2 w-80 space-y-2 rounded-xl bg-white p-3 text-xs dark:bg-stone-900">
                <div className="flex items-center justify-between border-b border-stone-100 pb-2 dark:border-stone-800">
                  <span className="font-bold text-stone-900 dark:text-white">Notificaciones</span>
                  <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-[#FD761A] dark:bg-orange-950/60">
                    2 nuevas
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="space-y-1 rounded-lg border border-orange-200/60 bg-orange-50/60 p-2.5 dark:border-orange-900/40 dark:bg-orange-950/20">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-bold text-stone-900 dark:text-white">
                        <Video className="h-3.5 w-3.5 text-[#FD761A]" />
                        Clase en vivo hoy
                      </span>
                      <span className="text-[10px] text-stone-500">En 2h</span>
                    </div>
                    <p className="text-[11px] text-stone-600 dark:text-stone-400">
                      Sesión de Q&A: Estabilidad en taludes dinámicos (18:00 hrs).
                    </p>
                  </div>

                  <div className="space-y-1 rounded-lg border border-stone-100 bg-stone-50 p-2.5 dark:border-stone-800 dark:bg-stone-800/50">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-stone-900 dark:text-white">
                        Rúbrica ISO 17024
                      </span>
                      <span className="text-[10px] text-stone-500">Ayer</span>
                    </div>
                    <p className="text-[11px] text-stone-600 dark:text-stone-400">
                      Se actualizaron los criterios de evaluación del Módulo 3.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
