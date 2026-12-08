"use client";

import Link from "next/link";
import { CheckCircle2, Award, Share2, Medal } from "lucide-react";
import { EnrolledCourse } from "@/features/learning/types";
import { siteHref } from "@/lib/site-url";

interface CompletedCoursesSectionProps {
  courses: EnrolledCourse[];
}

export function CompletedCoursesSection({ courses }: CompletedCoursesSectionProps) {
  const handleShare = (courseTitle: string, certCode: string) => {
    const url = new URL(siteHref(`/v/${certCode}`), window.location.origin).href;
    const text = `¡Certificación aprobada con éxito en ${courseTitle}! Código de verificación: ${certCode}`;
    if (navigator.share) {
      navigator.share({ title: courseTitle, text, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
      alert(
        "Enlace oficial de certificación copiado al portapapeles para compartir en LinkedIn o redes profesionales.",
      );
    }
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Medal className="h-5 w-5 text-[#0D1C2F]" />
          <h2 className="text-lg font-bold text-[#0D1C2F] sm:text-xl">Cursos Finalizados</h2>
        </div>
        <Link
          href="/aula/certificados"
          className="text-xs font-bold text-[#FD761A] hover:underline"
        >
          Ver registro histórico
        </Link>
      </div>

      <div className="space-y-4">
        {courses.map((course) => (
          <article
            key={course.id}
            className="shadow-xs flex flex-col items-start justify-between gap-6 rounded-2xl border border-stone-200/80 bg-white p-6 md:flex-row md:items-center"
          >
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#D5E3FD] bg-[#EFF4FF] text-[#FD761A]">
                <Award className="h-7 w-7" />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Aprobado • Calificación {course.score}/100</span>
                  </span>
                  <span className="text-[11px] font-bold text-[#45474C]">
                    Finalizado el {course.completedDate}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#0D1C2F] sm:text-lg">{course.title}</h3>

                <p className="max-w-2xl text-xs leading-relaxed text-[#45474C]">
                  {course.accreditationNorm ||
                    "Acreditado por Certifox Academy en conformidad con las normas internacionales de certificación por competencias."}
                </p>
              </div>
            </div>

            {course.certificateCode && (
              <div className="flex w-full shrink-0 flex-col items-stretch gap-2.5 sm:flex-row sm:items-center md:w-auto">
                <Link
                  href={siteHref(`/v/${course.certificateCode}`)}
                  className="shadow-xs inline-flex items-center justify-center gap-2 rounded-xl bg-[#151B2A] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-stone-800 sm:text-sm"
                >
                  <Award className="h-4 w-4 text-[#FD761A]" />
                  <span>Ver certificado obtenido</span>
                </Link>

                <button
                  type="button"
                  onClick={() => handleShare(course.title, course.certificateCode!)}
                  title="Compartir en LinkedIn"
                  className="inline-flex items-center justify-center rounded-xl bg-stone-100 p-2.5 text-xs font-bold text-[#0D1C2F] transition-colors hover:bg-stone-200"
                >
                  <Share2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
