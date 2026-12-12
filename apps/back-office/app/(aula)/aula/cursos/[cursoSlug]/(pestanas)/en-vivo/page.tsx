import { redirect } from "next/navigation";
import { ArrowUpRight, PlayCircle, Radio, Video } from "lucide-react";
import { StatusBadge } from "@/components/avala/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { ListCard, PanelGroup } from "@/features/teacher-panel/components/panel-ui";
import { isStudentView, loadCourseAula } from "@/features/aula/load";
import { whenLabel } from "@/lib/aula-format";
import { clock12 } from "@/lib/panel-format";
import { cn } from "@/lib/utils";
import type { AulaLive } from "@/features/aula/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "En vivo" };

/** Clases en vivo del curso: «Unirse» solo dentro de la ventana (15 min antes hasta el final). */
export default async function EnVivoPage({ params }: { params: Promise<{ cursoSlug: string }> }) {
  const { cursoSlug } = await params;
  if (!(await isStudentView())) redirect(`/aula/cursos/${cursoSlug}`);
  const access = await loadCourseAula(cursoSlug);
  if (access?.kind !== "granted") return null;
  const c = access.course;
  const now = new Date();

  const live = c.lives.filter((l) => l.state === "live");
  const upcoming = c.lives.filter((l) => l.state === "upcoming" || l.state === "unscheduled");
  const past = c.lives.filter((l) => l.state === "past").reverse();
  const recordings = c.blocks.flatMap((b) =>
    b.resources.filter((r) => r.kind === "RECORDING").map((r) => ({ ...r, blockTitle: b.title })),
  );

  if (c.lives.length === 0 && !c.roomUrl) {
    return (
      <p className="bg-popover border-border text-muted-foreground rounded-[var(--radius-md)] border border-dashed px-5 py-8 text-center text-[14px]">
        Este curso no tiene clases en vivo programadas.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {live.map((l) => (
        <div
          key={l.id}
          className="bg-danger-subtle/50 border-danger/30 flex flex-wrap items-center gap-4 rounded-[var(--radius-md)] border p-5"
        >
          <Radio aria-hidden className="text-danger-foreground size-6 motion-safe:animate-pulse" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <StatusBadge label="En vivo ahora" tone="danger" className="self-start" />
            <p className="text-foreground text-[18px] font-medium leading-[1.3]">{l.title}</p>
            <p className="text-muted-foreground text-[13px]">
              Entra con tu nombre completo para que el docente registre tu asistencia.
            </p>
          </div>
          {l.url && (
            <a href={l.url} target="_blank" rel="noopener noreferrer" className={buttonVariants()}>
              Unirse a la clase <ArrowUpRight aria-hidden className="size-4" />
            </a>
          )}
        </div>
      ))}

      {c.roomUrl && (
        <p className="text-muted-foreground text-[13px]">
          Sala del curso:{" "}
          <a
            href={c.roomUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground underline-offset-4 hover:underline"
          >
            {c.roomUrl}
          </a>
        </p>
      )}

      <PanelGroup title="Próximas" aside={upcoming.length > 0 ? `${upcoming.length}` : undefined}>
        <ListCard className="divide-border divide-y">
          {upcoming.length === 0 ? (
            <p className="text-muted-foreground px-4 py-6 text-[14px]">
              No hay más clases programadas.
            </p>
          ) : (
            upcoming.map((l) => <LiveRow key={l.id} l={l} now={now} />)
          )}
        </ListCard>
      </PanelGroup>

      {(past.length > 0 || recordings.length > 0) && (
        <PanelGroup title="Pasadas y grabaciones">
          <ListCard className="divide-border divide-y">
            {recordings.map((r) => (
              <a
                key={r.id}
                href={`/aula/cursos/${c.slug}`}
                className="hover:bg-muted/60 flex min-h-[58px] items-center gap-3 px-4 py-3 transition-colors"
              >
                <span className="bg-muted text-foreground flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)]">
                  <PlayCircle aria-hidden className="size-[18px]" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-foreground truncate text-[14px] font-medium">
                    {r.title}
                  </span>
                  <span className="text-muted-foreground truncate text-[12px]">
                    Grabación · {r.blockTitle}
                  </span>
                </span>
                <StatusBadge label="Ver en Contenido" tone="neutral" />
              </a>
            ))}
            {past.map((l) => (
              <LiveRow key={l.id} l={l} now={now} />
            ))}
          </ListCard>
        </PanelGroup>
      )}
    </div>
  );
}

function LiveRow({ l, now }: { l: AulaLive; now: Date }) {
  const at = l.startsAt ? new Date(l.startsAt) : null;
  const past = l.state === "past";
  return (
    <div className="flex min-h-[58px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
      <span className="bg-muted text-foreground flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)]">
        <Video aria-hidden className="size-[18px]" />
      </span>
      <span className="flex min-w-0 flex-1 basis-[200px] flex-col gap-0.5">
        <span
          className={cn(
            "truncate text-[14px] font-medium",
            past ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {l.title}
        </span>
        <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
          {[l.provider, l.blockTitle].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="text-muted-foreground text-[12px] tabular-nums tracking-[0.01em]">
        {at
          ? `${whenLabel(at, now)}${l.durationMin > 0 ? ` – ${clock12(new Date(at.getTime() + l.durationMin * 60_000))}` : ""}`
          : "Fecha por definir"}
      </span>
      {past ? (
        <StatusBadge label="Terminó" tone="neutral" />
      ) : (
        <span
          className={cn(
            buttonVariants({ variant: "secondary", size: "sm" }),
            "pointer-events-none opacity-50",
          )}
          aria-disabled="true"
          title="Se habilita 15 minutos antes"
        >
          Unirse
        </span>
      )}
    </div>
  );
}
