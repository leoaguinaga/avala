import "server-only";
import { db } from "@/server/db";
import { orgInitials } from "@/lib/org-initials";
import { safeReturnTo } from "@/lib/safe-return";

/**
 * Aviso del curso sobre Ingresar / Regístrate cuando se llega desde «Matricularme»
 * (`?from=https://avala.pe/o/{org}/cursos/{curso}?matricula={grupo}`).
 */
export async function getReturnCourse(from: string | null | undefined) {
  const to = safeReturnTo(from);
  if (!to || !/^https?:/.test(to)) return null;
  const url = new URL(to);
  const m = /^\/o\/([a-z0-9-]{1,120})\/cursos\/([a-z0-9-]{1,120})\/?$/.exec(url.pathname);
  if (!m) return null;
  const course = await db.course
    .findFirst({
      where: { slug: m[2], published: true, organization: { slug: m[1] } },
      select: {
        id: true,
        title: true,
        organization: { select: { name: true, initials: true, accentColor: true } },
      },
    })
    .catch(() => null);
  if (!course?.organization) return null;
  const groupId = url.searchParams.get("matricula");
  const group = groupId
    ? await db.courseGroup
        .findFirst({ where: { id: groupId, courseId: course.id }, select: { name: true } })
        .catch(() => null)
    : null;
  return {
    title: course.title,
    initials: orgInitials(course.organization.name, course.organization.initials),
    color: course.organization.accentColor || "#2A2A28",
    groupName: group?.name ?? null,
  };
}

export function ReturnBanner({
  course,
  note,
}: {
  course: NonNullable<Awaited<ReturnType<typeof getReturnCourse>>>;
  note: string;
}) {
  return (
    <div className="bg-muted text-foreground/80 mb-7 grid grid-cols-[40px_minmax(0,1fr)] items-center gap-3 rounded-[var(--radius-lg)] px-3.5 py-3 text-[14px]">
      <span
        aria-hidden="true"
        className="bg-org grid size-10 place-items-center rounded-[10px] text-[13px] font-semibold text-white"
        style={{ "--org": course.color }}
      >
        {course.initials}
      </span>
      <span>
        <b className="text-foreground block font-medium">{course.title}</b>
        {note}
      </span>
    </div>
  );
}
