"use client";

import { useMemo, useSyncExternalStore } from "react";
import { CircleCheck, CircleX, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AulaReviewQuestion } from "../types";

type Answers = Record<string, number>;
const storageKey = (lessonId: string) => `avala:repaso:${lessonId}`;
const CHANGE = "avala:repaso";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

function readRaw(lessonId: string) {
  try {
    return localStorage.getItem(storageKey(lessonId)) ?? "{}";
  } catch {
    return "{}";
  }
}

function writeAnswers(lessonId: string, answers: Answers | null) {
  try {
    if (answers) localStorage.setItem(storageKey(lessonId), JSON.stringify(answers));
    else localStorage.removeItem(storageKey(lessonId));
  } catch {
    // Navegación privada sin almacenamiento: el repaso no se recuerda.
  }
  window.dispatchEvent(new Event(CHANGE));
}

/** Cuántas preguntas del repaso respondió el alumno en este navegador (0 en el servidor). */
export function useReviewAnswered(lessonId: string, questionIds: string[]): number {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(lessonId),
    () => "{}",
  );
  try {
    const parsed = JSON.parse(raw) as Answers;
    return questionIds.filter((id) => parsed?.[id] != null).length;
  } catch {
    return 0;
  }
}

/**
 * Repaso de un recurso (Figma 11 · A5b). No cuenta para la nota ni para el certificado: el alumno
 * elige, ve al instante si acertó y la explicación del docente. Las respuestas se recuerdan solo en
 * este navegador (no hay nada que calificar en el servidor).
 */
export function ReviewQuiz({
  lessonId,
  questions,
  onCollapse,
}: {
  lessonId: string;
  questions: AulaReviewQuestion[];
  /** Sesión (plan 006): cerrar el repaso respondido en una fila. */
  onCollapse?: () => void;
}) {
  // localStorage solo existe en el navegador: en el servidor (y al hidratar) no hay respuestas.
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(lessonId),
    () => "{}",
  );
  const answers = useMemo<Answers>(() => {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }, [raw]);

  const answer = (qid: string, choice: number) =>
    writeAnswers(lessonId, { ...answers, [qid]: choice });
  const reset = () => writeAnswers(lessonId, null);

  const done = questions.filter((q) => answers[q.id] != null).length;
  const right = questions.filter((q) => answers[q.id] === q.correct).length;

  return (
    <section
      aria-label="Repaso"
      className="bg-muted border-border flex flex-col rounded-[var(--radius-lg)] border px-[5px] pb-[5px]"
    >
      <header className="flex min-h-[38px] flex-wrap items-center gap-x-2 gap-y-0.5 px-2.5 py-2.5">
        <h3 className="text-foreground min-w-0 flex-1 text-[14px] font-medium leading-[1.3]">
          Repaso · {questions.length} {questions.length === 1 ? "pregunta" : "preguntas"}
        </h3>
        <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
          {done === questions.length && done > 0
            ? `${right} de ${questions.length} correctas`
            : `${done} de ${questions.length} respondidas`}{" "}
          · no cuenta para tu nota
        </span>
      </header>
      <ol className="bg-popover border-border divide-border flex flex-col divide-y overflow-hidden rounded-[var(--radius-md)] border">
        {questions.map((q, i) => {
          const chosen = answers[q.id];
          const answered = chosen != null;
          return (
            <li key={q.id} className="flex flex-col gap-2.5 px-4 py-3.5">
              <p className="text-muted-foreground text-[12px] font-medium tracking-[0.01em]">
                Pregunta {i + 1} de {questions.length}
                {q.kind === "TRUE_FALSE" && " · verdadero o falso"}
              </p>
              <p className="text-foreground text-[15px] font-medium leading-[1.4]">{q.prompt}</p>
              <div
                role="radiogroup"
                aria-label={`Respuestas de la pregunta ${i + 1}`}
                className={cn(
                  q.kind === "TRUE_FALSE" ? "grid grid-cols-2 gap-2" : "flex flex-col gap-1.5",
                )}
              >
                {q.options.map((o, j) => {
                  const isRight = answered && j === q.correct;
                  const isWrong = answered && j === chosen && j !== q.correct;
                  return (
                    <button
                      key={j}
                      type="button"
                      role="radio"
                      aria-checked={chosen === j}
                      disabled={answered}
                      onClick={() => answer(q.id, j)}
                      className={cn(
                        "flex min-h-[42px] items-center gap-2.5 rounded-[10px] border px-3 py-2 text-left text-[14px] transition-colors disabled:cursor-default",
                        q.kind === "TRUE_FALSE" && !answered && "justify-center font-medium",
                        isRight
                          ? "border-success bg-success-subtle"
                          : isWrong
                            ? "border-danger bg-danger-subtle"
                            : "border-border hover:bg-muted/60",
                      )}
                    >
                      {answered &&
                        (isRight ? (
                          <CircleCheck aria-hidden className="text-success size-4 shrink-0" />
                        ) : isWrong ? (
                          <CircleX aria-hidden className="text-danger size-4 shrink-0" />
                        ) : (
                          <span className="border-input size-4 shrink-0 rounded-full border-[1.5px]" />
                        ))}
                      {!answered && q.kind === "SINGLE" && (
                        <span className="border-input size-4 shrink-0 rounded-full border-[1.5px]" />
                      )}
                      <span className="text-foreground min-w-0 flex-1">{o}</span>
                      {chosen === j && (
                        <span
                          className={cn(
                            "shrink-0 text-[12px] font-medium",
                            isRight ? "text-success-foreground" : "text-danger-foreground",
                          )}
                        >
                          {isRight ? "Tu respuesta · correcta" : "Tu respuesta"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {answered && q.explanation && (
                <p className="bg-muted text-muted-foreground rounded-[10px] px-3.5 py-2.5 text-[14px] leading-[1.5]">
                  {q.explanation}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {(done > 0 || onCollapse) && (
        <div className="flex items-center gap-4 px-2.5 pb-1 pt-2.5">
          {done > 0 && (
            <button
              type="button"
              onClick={reset}
              className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 text-[12px] font-medium"
            >
              <RotateCcw aria-hidden className="size-3.5" />
              Responder de nuevo
            </button>
          )}
          {onCollapse && done === questions.length && done > 0 && (
            <button
              type="button"
              onClick={onCollapse}
              className="text-muted-foreground hover:text-foreground text-[12px] font-medium"
            >
              Cerrar repaso
            </button>
          )}
        </div>
      )}
    </section>
  );
}
