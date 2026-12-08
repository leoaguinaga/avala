"use client";

import Link from "next/link";
import Image from "next/image";
import { sanitizeMediaUrl } from "@/lib/image-utils";
import {
  PlayCircle,
  ArrowRight,
  BookOpen,
  Clock,
  ShieldCheck,
  Flame,
  Video,
  Layers,
  Calendar,
  Compass,
} from "lucide-react";
import { StudentProfile, EnrolledCourse } from "@/features/learning/types";
import { siteHref } from "@/lib/site-url";

interface StudentDashboardViewProps {
  initialProfile?: StudentProfile;
  initialCourses?: EnrolledCourse[];
}

export function StudentDashboardView({
  initialProfile,
  initialCourses = [],
}: StudentDashboardViewProps) {
  const activeCourses = initialCourses.filter((c) => c.status !== "completed");
  const completedCourses = initialCourses.filter((c) => c.status === "completed");
  const priorityCourse =
    initialCourses.find((c) => c.status === "in_progress") || initialCourses[0];

  return (
    <div className="space-y-6">
      {/* HERO: Reanudar Sesión Prioritaria */}
      {priorityCourse ? (
        <section className="relative overflow-hidden rounded-2xl border border-stone-800 bg-[#151B2A] p-6 text-white shadow-lg lg:p-7">
          <div className="pointer-events-none absolute -bottom-10 -right-10 h-72 w-72 rounded-full bg-gradient-to-br from-[#FD761A]/20 to-transparent blur-2xl" />

          <div className="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            {/* Main Info */}
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#FD761A]/40 bg-[#FD761A]/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FD761A]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#FD761A]" />
                  {priorityCourse.status === "pending_confirmation"
                    ? "Matrícula en validación"
                    : "Curso en desarrollo"}
                </span>
                <span className="text-xs font-semibold text-stone-400">
                  • {priorityCourse.categoryLabel}
                </span>
                <span className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Credencial Oficial
                </span>
              </div>

              <div>
                <h2 className="text-xl font-bold leading-tight tracking-tight text-white lg:text-2xl">
                  {priorityCourse.title}
                </h2>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-300 lg:text-sm">
                  <Layers className="h-4 w-4 shrink-0 text-stone-400" />
                  <span>
                    Docente: {priorityCourse.instructorName} • {priorityCourse.school}
                  </span>
                </p>
              </div>

              {/* Progress Box */}
              <div className="space-y-2.5 rounded-xl border border-stone-700/60 bg-stone-900/90 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex min-w-0 items-center gap-2 text-white">
                    <PlayCircle className="w-4.5 h-4.5 shrink-0 text-[#FD761A]" />
                    <div className="truncate">
                      <span className="text-stone-400">Próxima lección: </span>
                      <strong className="font-semibold text-white">
                        {priorityCourse.nextLessonTitle || "Continuar temario"}
                      </strong>
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 font-mono font-bold text-[#FD761A]">
                    {priorityCourse.progressPercentage}% completado
                  </span>
                </div>

                {/* Progress Bar (AC-13) */}
                <div className="h-2 w-full overflow-hidden rounded-full border border-stone-800 bg-stone-950/80 p-0.5">
                  <div
                    className="w-(--w) h-full rounded-full bg-[#FD761A] transition-all duration-500"
                    style={{ "--w": `${priorityCourse.progressPercentage}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-stone-400">
                  <span>
                    {priorityCourse.lessonsCompleted} de {priorityCourse.totalLessons} lecciones
                    completadas
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-stone-300">
                    <Clock className="h-3.5 w-3.5 text-[#FD761A]" />
                    {priorityCourse.status === "completed"
                      ? "Programa finalizado con éxito"
                      : "Avance persistente en tiempo real"}
                  </span>
                </div>
              </div>
            </div>

            {/* Thumbnail & Quick Play CTA */}
            <div className="flex flex-col justify-center lg:col-span-5">
              <div className="group relative overflow-hidden rounded-xl border border-stone-700/70 bg-stone-900/90 shadow-md">
                <div className="relative h-36 w-full overflow-hidden bg-stone-800">
                  <Image
                    src={sanitizeMediaUrl(priorityCourse.image)}
                    alt={priorityCourse.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 400px"
                    className="object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/40 to-transparent" />

                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FD761A] text-white shadow-lg transition-transform group-hover:scale-110">
                      <PlayCircle className="h-6 w-6" />
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 bg-stone-900/95 p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium text-stone-300">
                      {priorityCourse.school}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Aula habilitada
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/aula/cursos/${priorityCourse.slug}`}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#FD761A] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#e05d04]"
                    >
                      <span>
                        {priorityCourse.status === "completed"
                          ? "Repasar lecciones"
                          : "Entrar al aula"}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>

                    <Link
                      href={`/aula/cursos/${priorityCourse.slug}`}
                      title="Ver temario y recursos"
                      className="shrink-0 rounded-lg border border-stone-700 p-2.5 text-stone-300 transition-colors hover:bg-stone-800 hover:text-white"
                    >
                      <BookOpen className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-orange-100 text-[#FD761A] dark:bg-orange-950/60">
            <BookOpen className="size-8" />
          </div>
          <h2 className="text-xl font-bold text-stone-900 dark:text-white">
            ¡Bienvenido a tu Campus Virtual Certifox!
          </h2>
          <p className="mx-auto max-w-md text-xs text-stone-500 sm:text-sm">
            Aquí podrás seguir el avance de tus certificaciones, reproducir clases técnicas y
            gestionar tus credenciales oficiales.
          </p>
          <div>
            <Link
              href={siteHref("/cursos")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FD761A] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#e05d04]"
            >
              <span>Explorar catálogo de cursos</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}

      {/* GRID OPERATIVO EN 2 COLUMNAS (65% / 35%) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* COLUMNA PRINCIPAL (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          {/* Cursos en Progreso */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-stone-900 dark:text-white">En progreso</h3>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                  {activeCourses.length} cursos
                </span>
              </div>

              <div className="flex items-center gap-1 text-xs font-semibold">
                <span className="rounded-md bg-[#151B2A] px-3 py-1 font-bold text-white">
                  Activos ({activeCourses.length})
                </span>
                <Link
                  href="/aula/cursos"
                  className="rounded-md px-3 py-1 text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-white"
                >
                  Finalizados ({completedCourses.length})
                </Link>
              </div>
            </div>

            {activeCourses.length === 0 ? (
              <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-xs text-stone-400 dark:border-stone-800 dark:bg-stone-900">
                No tienes programas pendientes en este momento.
              </div>
            ) : (
              activeCourses.map((course) => (
                <div
                  key={course.id}
                  className="shadow-2xs flex flex-col items-center gap-4 rounded-xl border border-stone-200 bg-white p-4 transition-all hover:border-stone-300 sm:flex-row dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-700"
                >
                  <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-lg bg-stone-100 sm:w-44 dark:bg-stone-800">
                    <Image
                      src={sanitizeMediaUrl(course.image)}
                      alt={course.title}
                      fill
                      sizes="(max-width: 640px) 100vw, 176px"
                      className="object-cover"
                    />
                    <span className="absolute left-2 top-2 rounded bg-[#151B2A]/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                      {course.category}
                    </span>
                  </div>

                  <div className="w-full min-w-0 flex-1 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#FD761A]">
                        {course.lessonsCompleted} de {course.totalLessons} lecciones
                      </span>
                      <span className="font-mono text-xs font-bold text-stone-900 dark:text-white">
                        {course.progressPercentage}%
                      </span>
                    </div>

                    <h4 className="truncate text-sm font-bold text-stone-900 dark:text-white">
                      {course.title}
                    </h4>

                    {/* Progress Bar (AC-13) */}
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                      <div
                        className="w-(--w) h-full rounded-full bg-[#FD761A] transition-all duration-300"
                        style={{ "--w": `${course.progressPercentage}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="flex items-center gap-1 truncate text-xs text-stone-500 dark:text-stone-400">
                        <PlayCircle className="h-3.5 w-3.5 text-[#FD761A]" />
                        <span>{course.nextLessonTitle || "Continuar clase"}</span>
                      </span>
                      <Link
                        href={`/aula/cursos/${course.slug}`}
                        className="shrink-0 rounded-lg bg-stone-100 px-3 py-1.5 text-xs font-bold text-stone-900 transition-colors hover:bg-stone-200 dark:bg-stone-800 dark:text-white dark:hover:bg-stone-700"
                      >
                        {course.status === "pending_confirmation" ? "Ver estado" : "Reanudar"}
                      </Link>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Banner Catálogo */}
          <div className="flex items-center justify-between rounded-xl border border-dashed border-stone-300 bg-stone-50 p-4 dark:border-stone-700 dark:bg-stone-900/40">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-orange-200 bg-orange-100 text-[#FD761A] dark:border-orange-900 dark:bg-orange-950/60">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <h5 className="text-xs font-bold text-stone-900 dark:text-white">
                  ¿Deseas ampliar tu perfil técnico?
                </h5>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  Explora certificaciones alineadas a estándares internacionales ISO y OSHA.
                </p>
              </div>
            </div>

            <Link
              href={siteHref("/cursos")}
              className="ml-4 flex shrink-0 items-center gap-1 text-xs font-bold text-[#FD761A] hover:underline"
            >
              <span>Explorar catálogo</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* COLUMNA LATERAL (4 cols) */}
        <div className="space-y-6 lg:col-span-4">
          {/* Métricas compactas */}
          <div className="grid grid-cols-2 gap-3">
            <div className="shadow-2xs flex flex-col rounded-xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Horas Estimadas
              </span>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-xl font-bold text-stone-900 dark:text-white">
                  {initialProfile?.totalHours || 0}
                </span>
                <span className="text-xs text-stone-400">h</span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                <div className="h-full w-3/5 rounded-full bg-[#151B2A] dark:bg-stone-200" />
              </div>
            </div>

            <div className="shadow-2xs flex flex-col rounded-xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Certificados
              </span>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="text-xl font-bold text-[#FD761A]">
                  {initialProfile?.totalCertificates || 0}
                </span>
                <Flame className="w-4.5 h-4.5 fill-[#FD761A] text-[#FD761A]" />
              </div>
              <span className="mt-2 text-[10px] text-stone-400">Aprobados oficialmente</span>
            </div>
          </div>

          {/* Agenda Operativa: Eventos y Entregas */}
          <div className="shadow-2xs space-y-3 rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
            <div className="flex items-center justify-between border-b border-stone-100 pb-2 dark:border-stone-800">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-900 dark:text-white">
                <Calendar className="h-4 w-4 text-[#FD761A]" />
                Evaluaciones & Tareas
              </h3>
              <Link
                href="/aula/tareas"
                className="text-[10px] font-bold text-[#FD761A] hover:underline"
              >
                Ver todas
              </Link>
            </div>

            <div className="space-y-3">
              <div className="space-y-2 rounded-lg border border-orange-200/70 bg-orange-50/80 p-3 dark:border-orange-900/50 dark:bg-orange-950/30">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#FD761A]">
                    <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#FD761A]" />
                    Evaluación Continua
                  </span>
                  <span className="text-[10px] font-semibold text-orange-700 dark:text-orange-400">
                    Activa
                  </span>
                </div>

                <div className="text-xs font-bold leading-snug text-stone-900 dark:text-white">
                  Informe Técnico & Rúbrica Práctica
                </div>

                <p className="text-[11px] text-stone-600 dark:text-stone-400">
                  Entrega tus evidencias de campo en la sección de Tareas para completar el curso.
                </p>

                <Link
                  href="/aula/tareas"
                  className="shadow-xs inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#FD761A] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#e05d04]"
                >
                  <Video className="h-4 w-4" />
                  <span>Ir a entregar tarea</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
