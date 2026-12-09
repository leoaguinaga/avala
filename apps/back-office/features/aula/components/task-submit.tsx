"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { submitTaskAction } from "../actions";

/**
 * Entrega de una tarea: un enlace (Drive, OneDrive, YouTube…) o un texto. Si ya hay una entrega en
 * revisión u observada, la reemplaza.
 */
export function TaskSubmit({
  enrollmentId,
  assessmentId,
  hasSubmission,
}: {
  enrollmentId: string;
  assessmentId: string;
  hasSubmission: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(!hasSubmission);
  const [value, setValue] = useState("");
  const [pending, start] = useTransition();
  const id = `entrega-${assessmentId}`;

  if (!open) {
    return (
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        Reemplazar mi entrega
      </Button>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await submitTaskAction(enrollmentId, assessmentId, value);
          if (!res.success) return void toast.error(res.error);
          toast.success("Entregaste tu tarea. El docente la revisará.");
          setValue("");
          setOpen(false);
          router.refresh();
        });
      }}
      className="flex flex-col gap-2"
    >
      <label htmlFor={id} className="text-foreground text-[13px] font-medium">
        Tu entrega
      </label>
      <textarea
        id={id}
        rows={3}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Pega el enlace a tu archivo (Drive, OneDrive…) o escribe tu respuesta"
        className="border-input bg-popover text-foreground placeholder:text-muted-foreground focus-visible:ring-ring rounded-[var(--radius-sm)] border px-3 py-2 text-[14px] leading-[1.45] outline-none focus-visible:ring-2"
      />
      <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
        Si es un enlace de Drive, compártelo como «Cualquier persona con el enlace».
      </p>
      <div className="flex gap-2">
        <Button size="sm" type="submit" disabled={pending || value.trim().length < 5}>
          {pending ? "Enviando…" : "Entregar"}
        </Button>
        {hasSubmission && (
          <Button size="sm" variant="ghost" type="button" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}
