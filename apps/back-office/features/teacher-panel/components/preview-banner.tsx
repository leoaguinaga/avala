"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, X } from "lucide-react";
import { ViewAsStudentDialog } from "./view-as-student-dialog";
import type { PreviewGroupOption } from "@/server/services/teacher-panel.service";

/** Aviso oscuro de P18: qué grupo y qué día se está mirando, y cómo salir. */
export function PreviewBanner({
  courseTitle,
  groupName,
  dayLabel,
  groups,
  groupId,
  day,
  exitHref,
}: {
  courseTitle: string;
  groupName: string;
  dayLabel: string;
  groups: PreviewGroupOption[];
  groupId: string;
  day: string;
  exitHref: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-primary text-primary-foreground sticky top-0 z-30 flex min-h-[52px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 sm:px-6">
      <Eye aria-hidden className="size-4 shrink-0" />
      <p className="min-w-0 flex-1 text-[14px] leading-[1.45]">
        <span className="font-medium">Vista de alumno</span>
        <span className="opacity-70">
          {" "}
          · {courseTitle} · {groupName} · como el {dayLabel} · no se guarda avance ni entregas
        </span>
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-9 rounded-[var(--radius-sm)] border border-white/25 px-3 text-[13px] font-medium transition-colors hover:bg-white/10"
      >
        Cambiar grupo o fecha
      </button>
      <Link
        href={exitHref}
        className="flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] bg-white/10 px-3 text-[13px] font-medium transition-colors hover:bg-white/20"
      >
        <X aria-hidden className="size-4" />
        Salir de la vista previa
      </Link>
      <ViewAsStudentDialog
        open={open}
        onOpenChange={setOpen}
        groups={groups}
        initialGroupId={groupId}
        initialDay={day}
      />
    </div>
  );
}
