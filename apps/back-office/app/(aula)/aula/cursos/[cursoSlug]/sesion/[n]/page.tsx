import { notFound, redirect } from "next/navigation";
import { SessionView } from "@/features/aula/components/session-view";
import { isStudentView, loadCourseAula } from "@/features/aula/load";
import { sessionPageData } from "@/features/aula/session-data";

export const dynamic = "force-dynamic";

/**
 * Plan 006 · Una sesión del curso en una página (Figma 11 · S1–S3, SM1). `n` es el número global
 * de la sesión (1 = la primera del curso). Sin acceso, vuelve a la portada del curso, que explica
 * el estado de la matrícula.
 */
export default async function SesionPage({
  params,
}: {
  params: Promise<{ cursoSlug: string; n: string }>;
}) {
  const { cursoSlug, n } = await params;
  if (!(await isStudentView())) redirect(`/aula/cursos/${cursoSlug}`);
  const access = await loadCourseAula(cursoSlug);
  if (!access) notFound();
  if (access.kind !== "granted") redirect(`/aula/cursos/${cursoSlug}`);
  const data = sessionPageData(access.course, Number(n));
  if (!data) notFound();
  return <SessionView key={n} data={data} slug={access.course.slug} />;
}
