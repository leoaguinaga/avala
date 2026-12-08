"use client";

import { useCampusRole } from "@/features/campus/context/campus-role-context";
import { Calendar as CalendarIcon } from "lucide-react";

export default function CampusCalendarioPage() {
  const { role } = useCampusRole();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-stone-900 sm:text-2xl dark:text-white">
              Calendario de Clases & Eventos
            </h1>
            <span className="rounded-full border border-orange-200 bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#FD761A] dark:border-orange-900/60 dark:bg-orange-950/60">
              Próximamente
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-500 sm:text-sm dark:text-stone-400">
            {role === "student"
              ? "Cronograma de sesiones síncronas en vivo, talleres de simulador y fechas de entrega."
              : "Programación de clases magistrales, sesiones de consulta y aperturas de evaluación."}
          </p>
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-orange-100 text-[#FD761A] dark:bg-orange-950/60">
          <CalendarIcon className="size-6" />
        </div>
        <h3 className="text-base font-bold text-stone-900 dark:text-white">
          Agenda Sincrónica (En desarrollo)
        </h3>
        <p className="mx-auto max-w-md text-xs text-stone-500 dark:text-stone-400">
          Las sesiones en vivo de tus cursos activos se enlazan directamente desde el panel
          principal y el aula de cada curso.
        </p>
      </div>
    </div>
  );
}
