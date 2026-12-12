import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/server/auth";
import { getClassroomData } from "@/server/services/classroom.service";
import { ClassroomView } from "@/features/classroom/components/classroom-view";
import { Clock, ArrowLeft, MessageCircle, BookOpen } from "lucide-react";
import { siteHref } from "@/lib/site-url";
import { isStudentView, loadCourseAula } from "@/features/aula/load";
import { CourseContent } from "@/features/aula/components/course-content";
import { AVALA_SUPPORT } from "@/lib/avala-support";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{
    cursoSlug: string;
  }>;
}

export default async function CampusClassroomPage({ params }: PageProps) {
  const { cursoSlug } = await params;

  // Alumno (plan 005): el layout ya resolvió el acceso; aquí solo va el contenido por bloques.
  if (await isStudentView()) {
    const access = await loadCourseAula(cursoSlug);
    if (access?.kind !== "granted") return null;
    return <CourseContent course={access.course} />;
  }

  // Equipo: vista legacy del aula (se reemplaza por «Ver como alumno», plan 004 §5).
  const session = await getSession();

  if (!session) {
    redirect(`/ingresar?from=/aula/cursos/${cursoSlug}`);
  }

  const classroomData = await getClassroomData(session, cursoSlug);

  if (!classroomData) {
    notFound();
  }

  // AC-11: Matrícula pendiente no permite reproducir lecciones
  if (classroomData.accessStatus === "PENDING_PAYMENT") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="space-y-6 rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-800/80 dark:bg-amber-950/60">
            <Clock className="size-8 animate-pulse" />
          </div>

          <div className="space-y-2">
            <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:border-amber-800/60 dark:bg-amber-950/60">
              Pago Pendiente de Confirmación
            </span>
            <h1 className="text-xl font-bold text-stone-900 sm:text-2xl dark:text-white">
              {classroomData.course.title}
            </h1>
            <p className="mx-auto max-w-lg text-xs leading-relaxed text-stone-600 sm:text-sm dark:text-stone-400">
              Tu solicitud de matrícula ha sido registrada. Por seguridad y normativa técnica, el
              aula virtual se habilitará de forma automática en cuanto el docente o centro
              acreditador confirme tu abono.
            </p>
          </div>

          {/* Banner de contacto WhatsApp */}
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-left dark:border-emerald-900/60 dark:bg-emerald-950/40">
            <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="text-xs text-stone-700 dark:text-stone-300">
              <span className="block font-bold text-emerald-900 dark:text-emerald-300">
                ¿Ya realizaste tu transferencia o pago Yape/Plin?
              </span>
              <span>
                Comunícate por WhatsApp con el docente o envía tu constancia de pago para agilizar
                la activación de tus credenciales.
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
            <Link
              href="/aula/cursos"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-xs font-bold text-stone-700 transition-colors hover:bg-stone-50 sm:w-auto dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Volver a Mis Cursos</span>
            </Link>

            <a
              href={`${AVALA_SUPPORT.whatsappHref}?text=${encodeURIComponent(
                `Hola, acabo de matricularme en ${classroomData.course.title} y quiero coordinar la validación de mi pago.`,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 sm:w-auto"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Coordinar activación por WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Usuario no matriculado
  if (classroomData.accessStatus === "NOT_ENROLLED") {
    return (
      <div className="mx-auto max-w-xl space-y-6 px-4 py-12 text-center">
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-8 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-orange-100 text-[#FD761A] dark:bg-orange-950/60">
            <BookOpen className="size-8" />
          </div>
          <h1 className="text-xl font-bold text-stone-900 dark:text-white">
            Aún no estás matriculado en este programa
          </h1>
          <p className="mx-auto max-w-md text-xs text-stone-500 sm:text-sm">
            Para acceder a las lecciones, evaluaciones y certificación oficial de{" "}
            <strong>{classroomData.course.title}</strong>, primero debes solicitar tu matrícula.
          </p>
          <div className="pt-2">
            <Link
              href={siteHref(
                classroomData.course.orgSlug
                  ? `/o/${classroomData.course.orgSlug}/cursos/${cursoSlug}`
                  : "/cursos",
              )}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FD761A] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#e05d04]"
            >
              <span>Ver ficha del curso y matricularme</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Acceso concedido (ACTIVE / COMPLETED / INSTRUCTOR_PREVIEW)
  return <ClassroomView initialData={classroomData} />;
}
