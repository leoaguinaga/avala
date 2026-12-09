"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { gradeSubmissionAction, observeSubmissionAction } from "../actions";
import { ListCard, PanelGroup } from "./panel-ui";

/** «Tu calificación» (P7): nota sobre 20 y comentario; guardar y pasar a la siguiente. */
export function GradeForm({
  submissionId,
  firstName,
  passingScore,
  nextHref,
}: {
  submissionId: string;
  firstName: string;
  passingScore: number;
  nextHref: string;
}) {
  const router = useRouter();
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [pending, start] = useTransition();
  const n = Number(score);
  const validScore = score !== "" && Number.isFinite(n) && n >= 0 && n <= 20;

  const done = (msg: string) => {
    toast.success(msg);
    router.push(nextHref);
    router.refresh();
  };

  return (
    <PanelGroup title="Tu calificación" aside={`Aprueba con ${passingScore}`}>
      <ListCard className="flex flex-col gap-4 p-4">
        <div className="flex flex-col gap-2">
          <label htmlFor="nota" className="text-foreground text-[14px] font-medium">
            Nota
          </label>
          <div className="bg-popover border-input focus-within:ring-ring flex h-11 w-[140px] items-center gap-2 rounded-[var(--radius-sm)] border px-3 focus-within:ring-2">
            <input
              id="nota"
              inputMode="decimal"
              value={score}
              onChange={(e) => setScore(e.target.value.replace(/[^\d.]/g, ""))}
              className="text-foreground min-w-0 flex-1 bg-transparent font-mono text-[15px] font-medium outline-none"
            />
            <span className="text-muted-foreground text-[12px]">/ 20</span>
          </div>
          {validScore && (
            <span
              className={
                n >= passingScore
                  ? "text-success-foreground text-[12px]"
                  : "text-danger-foreground text-[12px]"
              }
            >
              {n >= passingScore ? "Aprobada" : "Desaprobada"}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="comentario" className="text-foreground text-[14px] font-medium">
            Comentario para {firstName}
          </label>
          <textarea
            id="comentario"
            rows={4}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Qué hizo bien y qué puede mejorar."
            className="bg-popover border-input text-foreground placeholder:text-muted-foreground focus-visible:ring-ring w-full resize-y rounded-[var(--radius-sm)] border px-3 py-2.5 text-[15px] leading-[1.55] outline-none focus-visible:ring-2"
          />
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="secondary"
            disabled={pending || !feedback.trim()}
            title={!feedback.trim() ? "Escribe qué debe corregir" : undefined}
            onClick={() =>
              start(async () => {
                const res = await observeSubmissionAction(submissionId, feedback);
                if (!res.success) return void toast.error(res.error);
                done(`Entrega observada: ${firstName} puede corregirla y reenviarla`);
              })
            }
          >
            Observar con comentario
          </Button>
          <Button
            disabled={pending || !validScore}
            onClick={() =>
              start(async () => {
                const res = await gradeSubmissionAction({
                  submissionId,
                  score: n,
                  feedback: feedback.trim() || undefined,
                });
                if (!res.success) return void toast.error(res.error);
                done("Nota guardada");
              })
            }
          >
            {pending ? "Guardando…" : "Guardar nota y seguir"}
          </Button>
        </div>
      </ListCard>
    </PanelGroup>
  );
}
