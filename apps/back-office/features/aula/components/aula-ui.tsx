import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  ClipboardList,
  Radio,
  Unlock,
} from "lucide-react";
import { OrgMark } from "@/components/avala/org-mark";
import { StatusBadge } from "@/components/avala/status-badge";
import { ProgressMini } from "@/features/teacher-panel/components/panel-ui";
import { buttonVariants } from "@/components/ui/button";
import { dueLabel, relativeDay, whenLabel } from "@/lib/aula-format";
import { cn } from "@/lib/utils";
import { ASSESSMENT_KIND_LABEL, ASSESSMENT_STATE_BADGE, COURSE_STATE_BADGE } from "../labels";
import type { AgendaItem, CourseCard, OrgBrand, TaskRow } from "../types";

/** Piezas del aula del alumno. Mismo lenguaje visual que el panel (panel-ui). */

export function OrgLine({ org, extra }: { org: OrgBrand; extra?: string | null }) {
  return (
    <span className="text-muted-foreground flex min-w-0 items-center gap-2 text-[12px] tracking-[0.01em]">
      <OrgMark
        name={org.name}
        initials={org.initials}
        accentColor={org.accentColor}
        logoUrl={org.logoUrl}
        size="xs"
      />
      <span className="truncate">{[org.name, extra].filter(Boolean).join(" · ")}</span>
    </span>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-popover border-border flex flex-col items-start gap-2 rounded-[var(--radius-md)] border border-dashed px-5 py-6">
      <p className="text-foreground text-[15px] font-medium leading-[1.3]">{title}</p>
      {children && (
        <p className="text-muted-foreground max-w-prose text-[14px] leading-[1.45]">{children}</p>
      )}
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

/** Tarjeta de curso (Mis cursos, Inicio). */
export function CourseCardView({ card }: { card: CourseCard }) {
  const badge = COURSE_STATE_BADGE[card.state];
  const pending = card.state === "pending" || card.state === "observed";
  const href = pending
    ? (card.enrollmentHref ?? `/aula/cursos/${card.slug}`)
    : `/aula/cursos/${card.slug}`;
  const external = pending && !!card.enrollmentHref;
  return (
    <Link
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="bg-popover border-border hover:border-foreground/30 group flex min-w-0 flex-col gap-3 rounded-[var(--radius-md)] border p-4 transition-colors"
      style={{ boxShadow: `inset 3px 0 0 ${card.org.accentColor}` }}
    >
      <div className="flex items-start gap-2">
        <OrgLine org={card.org} extra={card.groupName} />
        <span className="flex-1" />
        <StatusBadge label={badge.label} tone={badge.tone} />
      </div>
      <h3 className="text-foreground text-[17px] font-medium leading-[1.3]">{card.title}</h3>
      {pending ? (
        <p className="text-muted-foreground text-[13px] leading-[1.45]">
          {card.state === "observed"
            ? `La organización observó tu pago${card.observedReason ? `: ${card.observedReason}` : "."} Revisa y vuelve a enviarlo.`
            : "Tu aula se abre cuando la organización confirme tu pago."}
        </p>
      ) : (
        <>
          <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] tracking-[0.01em]">
            <span>{capitalize(card.where)}</span>
            {card.scheduleLabel && <span>· {card.scheduleLabel}</span>}
          </div>
          {card.progress.total > 0 && card.state !== "finished" && (
            <ProgressMini value={card.progress.percent} />
          )}
          {card.next && card.state !== "finished" && (
            <p className="text-muted-foreground truncate text-[13px]">
              Sigue: <span className="text-foreground">{card.next.title}</span>
            </p>
          )}
        </>
      )}
      <span className="text-foreground mt-auto inline-flex items-center gap-1.5 text-[13px] font-medium">
        {pending
          ? "Ver estado de mi matrícula"
          : card.state === "finished"
            ? "Ver el curso"
            : "Entrar al aula"}
        {external ? (
          <ArrowUpRight aria-hidden className="size-4" />
        ) : (
          <ArrowRight
            aria-hidden
            className="size-4 transition-transform group-hover:translate-x-0.5"
          />
        )}
      </span>
    </Link>
  );
}

export function capitalize(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Fila de tarea (Inicio, Tareas). */
export function TaskRowView({
  task,
  now,
  showCourse = true,
}: {
  task: TaskRow;
  now: Date;
  showCourse?: boolean;
}) {
  const badge = ASSESSMENT_STATE_BADGE[task.state];
  const due = task.dueAt ? new Date(task.dueAt) : null;
  return (
    <Link
      href={`/aula/cursos/${task.courseSlug}/evaluaciones#${task.id}`}
      className="hover:bg-muted/60 flex min-h-[58px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 transition-colors"
    >
      <span className="bg-muted text-foreground flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)]">
        <ClipboardList aria-hidden className="size-[18px]" />
      </span>
      <span className="flex min-w-0 flex-1 basis-[200px] flex-col gap-0.5">
        <span className="text-foreground truncate text-[14px] font-medium leading-[1.3]">
          {task.title}
        </span>
        <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
          {[ASSESSMENT_KIND_LABEL[task.kind], showCourse ? task.courseTitle : task.blockTitle]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <span
        className={cn(
          "text-[12px] tabular-nums tracking-[0.01em]",
          task.state === "overdue" ? "text-warning-foreground" : "text-muted-foreground",
        )}
      >
        {task.submission?.score != null
          ? `Nota ${task.submission.score}/20`
          : task.state === "approved" || task.state === "submitted"
            ? ""
            : dueLabel(due, now)}
      </span>
      <StatusBadge label={badge.label} tone={badge.tone} />
    </Link>
  );
}

const AGENDA_ICON = { live: Radio, due: CalendarClock, block: Unlock } as const;

/** Fila de agenda (Inicio, Calendario). */
export function AgendaRowView({
  item,
  now,
  showDay = true,
}: {
  item: AgendaItem;
  now: Date;
  showDay?: boolean;
}) {
  const Icon = AGENDA_ICON[item.kind];
  const at = new Date(item.at);
  const live = item.kind === "live" && item.liveState === "live";
  return (
    <div className="flex min-h-[58px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)]",
          live ? "bg-danger-subtle text-danger-foreground" : "bg-muted text-foreground",
        )}
      >
        <Icon aria-hidden className={cn("size-[18px]", live && "motion-safe:animate-pulse")} />
      </span>
      <Link
        href={item.href}
        className="flex min-w-0 flex-1 basis-[200px] flex-col gap-0.5 hover:underline"
      >
        <span className="text-foreground truncate text-[14px] font-medium leading-[1.3]">
          {item.title}
        </span>
        <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
          {item.courseTitle} · {item.detail}
        </span>
      </Link>
      <span className="text-muted-foreground text-[12px] tabular-nums tracking-[0.01em]">
        {item.kind === "block"
          ? showDay
            ? relativeDay(at, now)
            : ""
          : item.kind === "due"
            ? dueLabel(at, now)
            : showDay
              ? whenLabel(at, now)
              : whenLabel(at, now).split(", ")[1]}
      </span>
      {item.kind === "live" &&
        (live && item.url ? (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ size: "sm" })}
          >
            Unirse <ArrowUpRight aria-hidden className="size-4" />
          </a>
        ) : live ? (
          <StatusBadge label="En vivo" tone="danger" />
        ) : null)}
    </div>
  );
}
