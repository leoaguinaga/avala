"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ViewAsStudentDialog } from "./view-as-student-dialog";
import type { PreviewGroupOption } from "@/server/services/teacher-panel.service";

/** Botón «Ver como alumno» de las cabeceras (abre P18s). */
export function PreviewButton({
  groups,
  initialGroupId,
  label = "Ver como alumno",
}: {
  groups: PreviewGroupOption[];
  initialGroupId?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Play aria-hidden className="size-4" />
        {label}
      </Button>
      <ViewAsStudentDialog
        open={open}
        onOpenChange={setOpen}
        groups={groups}
        initialGroupId={initialGroupId}
      />
    </>
  );
}
