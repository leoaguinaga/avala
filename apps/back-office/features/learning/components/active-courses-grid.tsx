"use client";

import Link from "next/link";
import { FolderOpen, Clock, ChevronRight, Receipt, Info, AlertCircle } from "lucide-react";
import { EnrolledCourse } from "@/features/learning/types";

interface ActiveCoursesGridProps {
  courses: EnrolledCourse[];
}

export function ActiveCoursesGrid({ courses }: ActiveCoursesGridProps) {
  const handleViewReceipt = (courseCode: string) => {
    alert(
      `Comprobante para el curso ${courseCode} recibido.\nEstado: En bandeja del instructor.\nPlazo de validación: Menos de 12 horas laborables.`,
    );
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-5 w-5 text-[#0D1C2F]" />
          <h2 className="text-lg font-bold text-[#0D1C2F] sm:text-xl">Mis Cursos Activos</h2>
        </div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#45474C]">
          {courses.length} Programas en proceso
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {courses.map((course) => {
          const isPending = course.status === "pending_confirmation";

          return (
            <article
              key={course.id}
              className="shadow-xs flex flex-col justify-between overflow-hidden rounded-2xl border border-stone-200/80 bg-white transition-shadow hover:shadow-md"
            >
              <div className="flex flex-col gap-4 p-6">
                {/* Status Badges */}
                <div className="flex items-start justify-between gap-2">
                  {isPending ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
                      <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                      <span>Pendiente de confirmación</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E3FD] bg-[#EFF4FF] px-2.5 py-1 text-xs font-bold text-[#0D1C2F]">
                      <span className="h-2 w-2 rounded-full bg-[#FD761A]" />
                      <span>{course.statusLabel}</span>
                    </span>
                  )}
                  <span className="font-mono text-[11px] font-bold text-[#45474C]">
                    ID: {course.code}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-[#0D1C2F] sm:text-lg">{course.title}</h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#45474C]">
                    {course.categoryLabel} • Instructor: {course.instructorName}
                  </p>
                </div>

                {/* Progress Bar (if in progress) */}
                {!isPending && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    <div className="flex justify-between text-xs text-[#45474C]">
                      <span>Avance académico</span>
                      <span className="font-bold text-[#0D1C2F]">
                        {course.lessonsCompleted} / {course.totalLessons} lecciones
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="w-(--w) h-full rounded-full bg-[#FD761A]"
                        style={{ "--w": `${course.progressPercentage}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Pending Confirmation Callout */}
                {isPending && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#D5E3FD] bg-[#EFF4FF] p-3.5">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#FD761A]" />
                    <div className="text-xs text-[#0D1C2F]">
                      <span className="block font-bold">Validación de inscripción</span>
                      <p className="mt-0.5 leading-snug text-[#45474C]">
                        {course.pendingNotice ||
                          "El docente habilitará tus lecciones tras validar tu comprobante de pago."}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Card Action Strip */}
              <div className="flex items-center justify-between border-t border-stone-100 bg-[#F8F9FF] px-6 py-3 text-xs">
                {isPending ? (
                  <>
                    <span className="text-[#45474C]">
                      {course.submissionTimeAgo || "Enviado recientemente"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleViewReceipt(course.code)}
                      className="inline-flex items-center gap-1.5 font-bold text-[#0D1C2F] transition-colors hover:text-[#FD761A]"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      <span>Ver comprobante</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5 text-[#45474C]">
                      <Clock className="h-3.5 w-3.5 text-stone-400" />
                      <span>Último acceso: {course.lastAccess || "Reciente"}</span>
                    </div>
                    <Link
                      href={`/aula/cursos/${course.slug}`}
                      className="inline-flex items-center gap-1 font-bold text-[#FD761A] transition-colors hover:text-[#9D4300]"
                    >
                      <span>Ir al curso</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
