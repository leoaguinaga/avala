"use client";

import Link from "next/link";
import { Video, Users, FileCheck, ArrowRight, MessageSquare, Layers } from "lucide-react";

export function TeacherDashboardView() {
  return (
    <div className="space-y-6">
      {/* HERO: Próxima Sesión a Dictar */}
      <section className="relative overflow-hidden rounded-2xl border border-stone-800 bg-[#151B2A] p-6 text-white shadow-lg lg:p-7">
        <div className="pointer-events-none absolute -bottom-10 -right-10 h-72 w-72 rounded-full bg-gradient-to-br from-[#FD761A]/20 to-transparent blur-2xl" />

        <div className="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#FD761A]/40 bg-[#FD761A]/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FD761A]">
                <span className="h-2 w-2 animate-ping rounded-full bg-[#FD761A]" />
                Sala Virtual • En 2 Horas
              </span>
              <span className="text-xs font-semibold text-stone-400">
                • 24 Estudiantes inscritos
              </span>
            </div>

            <div>
              <h2 className="text-xl font-bold leading-tight tracking-tight text-white lg:text-2xl">
                Sesión en Vivo: Dudas de Estabilidad y Maniobras Críticas
              </h2>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-300 lg:text-sm">
                <Layers className="h-4 w-4 shrink-0 text-stone-400" />
                <span>Curso: Seguridad Operativa en Maquinaria Pesada (Módulo 3)</span>
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-stone-700/60 bg-stone-900/90 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-400">Horario programado:</span>
                <strong className="font-semibold text-white">
                  Hoy • 18:00 - 19:30 hrs (GMT-5)
                </strong>
              </div>
              <p className="text-[11px] text-stone-400">
                La sala Zoom/Meet se habilitará 10 minutos antes para comprobación de audio y
                pizarra digital.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-center lg:col-span-5">
            <div className="space-y-4 rounded-xl border border-stone-700/80 bg-stone-900/95 p-5 shadow-md">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-stone-300">Estado del enlace:</span>
                <span className="flex items-center gap-1.5 font-bold text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Listo para transmitir
                </span>
              </div>

              <button
                type="button"
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FD761A] px-4 py-3 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#e05d04]"
              >
                <Video className="w-4.5 h-4.5" />
                <span>Iniciar Sala de Clase</span>
              </button>

              <div className="flex items-center justify-between border-t border-stone-800 pt-1 text-[11px] text-stone-400">
                <span>Grabación en la nube: Automática</span>
                <Link
                  href="/aula/cursos/OP-601"
                  className="font-semibold text-[#FD761A] hover:underline"
                >
                  Ver rúbrica
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* GRID EN 2 COLUMNAS (65% / 35%) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* COLUMNA PRINCIPAL (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          {/* Cursos Asignados */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  Cursos a mi cargo
                </h3>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                  3 activos
                </span>
              </div>

              <Link
                href="/aula/cursos"
                className="flex items-center gap-1 text-xs font-bold text-[#FD761A] hover:underline"
              >
                <span>Ver todos</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Curso 1 */}
            <div className="shadow-2xs space-y-3 rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FD761A]">
                  Cohorte 2025-II • 32 Alumnos
                </span>
                <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  Avance promedio: 68%
                </span>
              </div>

              <h4 className="text-sm font-bold text-stone-900 sm:text-base dark:text-white">
                Seguridad Operativa en Maquinaria Pesada (OP-601)
              </h4>

              <div className="grid grid-cols-1 gap-2 pt-1 text-xs sm:grid-cols-3">
                <div className="rounded-lg border border-stone-100 bg-stone-50 p-2.5 dark:border-stone-800 dark:bg-stone-800/60">
                  <span className="block text-[11px] text-stone-500">Entregas recibidas</span>
                  <strong className="text-sm font-bold text-stone-900 dark:text-white">
                    28 / 32
                  </strong>
                </div>

                <div className="rounded-lg border border-stone-100 bg-stone-50 p-2.5 dark:border-stone-800 dark:bg-stone-800/60">
                  <span className="block text-[11px] text-stone-500">Por calificar</span>
                  <strong className="text-sm font-bold text-[#FD761A]">4 pendientes</strong>
                </div>

                <div className="rounded-lg border border-stone-100 bg-stone-50 p-2.5 dark:border-stone-800 dark:bg-stone-800/60">
                  <span className="block text-[11px] text-stone-500">Siguiente clase</span>
                  <strong className="text-sm font-bold text-stone-900 dark:text-white">
                    Hoy 18:00
                  </strong>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-stone-100 pt-2 dark:border-stone-800">
                <Link
                  href="/aula/cursos/OP-601"
                  className="rounded-lg bg-[#151B2A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-stone-800"
                >
                  Gestionar temario
                </Link>
                <Link
                  href="/aula/tareas"
                  className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  Calificar rúbricas
                </Link>
              </div>
            </div>

            {/* Curso 2 */}
            <div className="shadow-2xs space-y-3 rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Cohorte 2025-II • 24 Alumnos
                </span>
                <span className="rounded bg-stone-100 px-2 py-0.5 text-xs font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                  Avance promedio: 35%
                </span>
              </div>

              <h4 className="text-sm font-bold text-stone-900 sm:text-base dark:text-white">
                Mantenimiento Predictivo Industrial (IND-5402)
              </h4>

              <div className="flex items-center gap-2 pt-1">
                <Link
                  href="/aula/cursos/IND-5402"
                  className="rounded-lg bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-900 transition-colors hover:bg-stone-200 dark:bg-stone-800 dark:text-white dark:hover:bg-stone-700"
                >
                  Ver grupo
                </Link>
                <span className="text-xs text-stone-500">2 tareas pendientes</span>
              </div>
            </div>
          </div>
        </div>

        {/* COLUMNA LATERAL (4 cols) */}
        <div className="space-y-6 lg:col-span-4">
          {/* Métricas Docentes */}
          <div className="grid grid-cols-2 gap-3">
            <div className="shadow-2xs flex flex-col rounded-xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Alumnos Activos
              </span>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="text-xl font-bold text-stone-900 dark:text-white">84</span>
                <Users className="h-4 w-4 text-stone-400" />
              </div>
              <span className="mt-2 text-[10px] text-stone-400">En 3 cohortes</span>
            </div>

            <div className="shadow-2xs flex flex-col rounded-xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Por Calificar
              </span>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="text-xl font-bold text-[#FD761A]">6</span>
                <FileCheck className="h-4 w-4 text-[#FD761A]" />
              </div>
              <span className="mt-2 text-[10px] text-stone-400">Rúbricas ISO</span>
            </div>
          </div>

          {/* Dudas y Preguntas de Alumnos */}
          <div className="shadow-2xs space-y-3 rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
            <div className="flex items-center justify-between border-b border-stone-100 pb-2 dark:border-stone-800">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-900 dark:text-white">
                <MessageSquare className="h-4 w-4 text-[#FD761A]" />
                Preguntas de Alumnos
              </h3>
              <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-[#FD761A] dark:bg-orange-950/60">
                2 nuevas
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="space-y-1 rounded-lg border border-stone-100 bg-stone-50 p-2.5 dark:border-stone-800 dark:bg-stone-800/50">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-900 dark:text-white">Carlos Mendoza</span>
                  <span className="text-[10px] text-stone-400">Hace 30m</span>
                </div>
                <p className="line-clamp-2 text-[11px] text-stone-600 dark:text-stone-400">
                  ¿El factor de seguridad en taludes con pendiente &gt; 35° requiere simulación
                  previa?
                </p>
                <Link
                  href="/aula/comunidad"
                  className="inline-block pt-0.5 text-[11px] font-bold text-[#FD761A] hover:underline"
                >
                  Responder al alumno →
                </Link>
              </div>

              <div className="space-y-1 rounded-lg border border-stone-100 bg-stone-50 p-2.5 dark:border-stone-800 dark:bg-stone-800/50">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-900 dark:text-white">Brunella E.</span>
                  <span className="text-[10px] text-stone-400">Hace 2h</span>
                </div>
                <p className="line-clamp-2 text-[11px] text-stone-600 dark:text-stone-400">
                  Consulta sobre la entrega de la rúbrica 3.1 en formato PDF homologado.
                </p>
                <Link
                  href="/aula/comunidad"
                  className="inline-block pt-0.5 text-[11px] font-bold text-[#FD761A] hover:underline"
                >
                  Responder al alumno →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
