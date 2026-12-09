import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { ClassroomView } from "@/features/classroom/components/classroom-view";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import { PreviewBanner } from "@/features/teacher-panel/components/preview-banner";
import { BLOCK_NOUN, blockWindows } from "@/lib/block-schedule";
import { dayTitle } from "@/lib/panel-format";
import { getClassroomData } from "@/server/services/classroom.service";
import { listPreviewGroups } from "@/server/services/teacher-panel.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Vista de alumno · Panel docente" };

/** Mediodía en Lima del día pedido (YYYY-MM-DD); hoy si no viene o no es válido. */
function parseDay(s: string | undefined): Date {
  if (s && /^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(`${s}T12:00:00-05:00`);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

/**
 * P18 · Ver como alumno: el aula de un grupo tal como la ve el alumno en una fecha. Los bloques que
 * aún no se abren aparecen cerrados; no se guarda avance ni entregas.
 */
export default async function VistaAlumnoPage({
  searchParams,
}: {
  searchParams: Promise<{ grupo?: string; fecha?: string }>;
}) {
  const { session, access } = await requirePanelAccess();
  const sp = await searchParams;
  const at = parseDay(sp.fecha);
  const groups = await listPreviewGroups(access, at);
  const group = groups.find((g) => g.id === sp.grupo) ?? groups[0];
  if (!group) {
    return (
      <div className="bg-background flex min-h-dvh items-center justify-center p-4">
        <div className="bg-card border-border flex max-w-md flex-col gap-3 rounded-[var(--radius-lg)] border p-7">
          <h1 className="text-foreground text-[30px] font-light leading-[1.1] tracking-[-0.02em]">
            Ver como alumno
          </h1>
          <p className="text-muted-foreground text-[14px] leading-[1.45]">
            Aún no tienes grupos con fechas. Cuando la organización cree uno para tus cursos, podrás
            ver su aula tal como la ve el alumno.
          </p>
          <Link href="/docente" className={buttonVariants({ variant: "secondary" })}>
            Volver al panel
          </Link>
        </div>
      </div>
    );
  }

  const data = await getClassroomData(session, group.courseSlug);
  if (!data || data.accessStatus !== "INSTRUCTOR_PREVIEW") notFound();

  const windows = blockWindows({
    label: group.blockLabel,
    count: data.modules.length,
    startsAt: new Date(group.startsAt),
    endsAt: group.endsAt ? new Date(group.endsAt) : null,
  });
  const modules = data.modules.map((m, i) => ({
    ...m,
    opensAt: windows[i]?.opensAt.toISOString() ?? null,
    locked: windows[i] ? windows[i].opensAt.getTime() > at.getTime() : false,
    lessons: m.lessons.map((l) => ({ ...l, isCompleted: false })),
  }));
  const preview = {
    ...data,
    modules,
    completedLessonsCount: 0,
    progressPercent: 0,
    blockNoun: BLOCK_NOUN[group.blockLabel].one,
  };

  return (
    <div className="bg-background min-h-dvh">
      <PreviewBanner
        courseTitle={group.courseTitle}
        groupName={group.groupName}
        dayLabel={dayTitle(at)}
        groups={groups}
        groupId={group.id}
        day={new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(at)}
        exitHref={`/docente/cursos/${group.courseSlug}/contenido`}
      />
      <ClassroomView
        key={`${group.id}-${sp.fecha ?? ""}`}
        initialData={preview}
        backHref={`/docente/cursos/${group.courseSlug}/contenido`}
        stickyTopClass="top-[52px]"
        previewLabel="Vista de alumno"
      />
    </div>
  );
}
