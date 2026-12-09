"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { updateSummaryAction } from "../actions";

export function SummaryEditor({
  courseId,
  initial,
  canEdit,
}: {
  courseId: string;
  initial: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  const dirty = value.trim() !== initial.trim();

  if (!canEdit) {
    return (
      <p className="text-foreground whitespace-pre-line text-[15px] leading-[1.55]">
        {initial || "Sin descripción."}
      </p>
    );
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await updateSummaryAction(courseId, value);
          if (!res.success) return void toast.error(res.error);
          toast.success("Descripción guardada");
          router.refresh();
        });
      }}
    >
      <label htmlFor="curso-resumen" className="sr-only">
        Descripción del curso
      </label>
      <textarea
        id="curso-resumen"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={7}
        maxLength={2000}
        placeholder="Qué aprenderá el alumno y para quién es el curso."
        className="bg-popover border-input text-foreground placeholder:text-muted-foreground focus-visible:ring-ring w-full resize-y rounded-[var(--radius-sm)] border px-3 py-2.5 text-[15px] leading-[1.55] outline-none focus-visible:ring-2"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
          {value.length} / 2000
        </span>
        <Button type="submit" disabled={!dirty || pending}>
          {pending ? "Guardando…" : "Guardar descripción"}
        </Button>
      </div>
    </form>
  );
}
