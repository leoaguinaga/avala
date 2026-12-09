"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { StatusBadge } from "@/components/avala/status-badge";
import { Button } from "@/components/ui/button";
import { ago } from "@/lib/panel-format";
import { cn } from "@/lib/utils";
import { answerTicketAction } from "../actions";
import { Cell, DataTable, EmptyRow, PanelGroup } from "./panel-ui";

export interface HelpQuestion {
  id: string;
  studentName: string;
  courseTitle: string;
  subject: string;
  message: string;
  groupName: string;
  createdAt: Date;
  answer: string | null;
  status: "open" | "answered" | "closed";
}

const STATUS = {
  open: { label: "Abierta", tone: "warning" },
  answered: { label: "Respondida", tone: "success" },
  closed: { label: "Cerrada", tone: "neutral" },
} as const;

/** Tabla de consultas (P17d); al abrir una fila se ve el mensaje y se responde ahí mismo. */
export function HelpQuestions({ questions, now }: { questions: HelpQuestion[]; now: string }) {
  const [openId, setOpenId] = useState<string | null>(
    questions.find((q) => q.status === "open")?.id ?? null,
  );
  const nowDate = new Date(now);

  return (
    <PanelGroup title="Consultas sobre el contenido" aside={questions.length}>
      <DataTable
        minWidth="min-w-[760px]"
        head={
          <>
            <Cell head className="w-[220px]">
              Alumno
            </Cell>
            <Cell head className="flex-1">
              Consulta
            </Cell>
            <Cell head className="w-[130px]">
              Grupo
            </Cell>
            <Cell head className="w-[110px]">
              Recibida
            </Cell>
            <Cell head className="w-[110px]">
              Estado
            </Cell>
          </>
        }
      >
        {questions.length === 0 ? (
          <EmptyRow>Tus alumnos no tienen consultas sobre el contenido.</EmptyRow>
        ) : (
          questions.map((q) => (
            <div key={q.id}>
              <button
                type="button"
                aria-expanded={openId === q.id}
                onClick={() => setOpenId(openId === q.id ? null : q.id)}
                className={cn(
                  "flex min-h-[58px] w-full items-center gap-3 px-4 py-2 text-left transition-colors",
                  openId === q.id ? "bg-muted/60" : "hover:bg-muted/60",
                )}
              >
                <span className="flex w-[220px] min-w-0 flex-col gap-0.5 leading-[1.3]">
                  <span className="text-foreground truncate text-[14px] font-medium">
                    {q.studentName}
                  </span>
                  <span className="text-muted-foreground truncate font-mono text-[12px]">
                    {q.courseTitle}
                  </span>
                </span>
                <span className="text-foreground min-w-0 flex-1 truncate text-[14px]">
                  {q.subject}
                </span>
                <span className="text-muted-foreground w-[130px] truncate text-[14px]">
                  {q.groupName}
                </span>
                <span className="text-muted-foreground w-[110px] text-[14px]">
                  {ago(new Date(q.createdAt), nowDate)}
                </span>
                <span className="w-[110px]">
                  <StatusBadge {...STATUS[q.status]} />
                </span>
              </button>
              {openId === q.id && <Answer question={q} />}
            </div>
          ))
        )}
      </DataTable>
    </PanelGroup>
  );
}

function Answer({ question: q }: { question: HelpQuestion }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="bg-card border-border flex flex-col gap-3 border-t px-4 py-4">
      <p className="text-foreground whitespace-pre-line text-[15px] leading-[1.55]">{q.message}</p>
      {q.answer ? (
        <div className="bg-success-subtle rounded-[var(--radius-sm)] px-3 py-2.5">
          <p className="text-success-foreground text-[12px] font-medium">Tu respuesta</p>
          <p className="text-foreground whitespace-pre-line text-[14px] leading-[1.5]">
            {q.answer}
          </p>
        </div>
      ) : q.status === "closed" ? (
        <p className="text-muted-foreground text-[14px]">La consulta se cerró sin respuesta.</p>
      ) : (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            start(async () => {
              const res = await answerTicketAction(q.id, text);
              if (!res.success) return void toast.error(res.error);
              toast.success("Respuesta enviada");
              router.refresh();
            });
          }}
        >
          <label htmlFor={`respuesta-${q.id}`} className="sr-only">
            Respuesta
          </label>
          <textarea
            id={`respuesta-${q.id}`}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Responde a ${q.studentName.split(/\s+/)[0]}…`}
            className="bg-popover border-input text-foreground placeholder:text-muted-foreground focus-visible:ring-ring w-full resize-y rounded-[var(--radius-sm)] border px-3 py-2.5 text-[15px] leading-[1.55] outline-none focus-visible:ring-2"
          />
          <div className="flex justify-end">
            <Button type="submit" disabled={pending || !text.trim()}>
              {pending ? "Enviando…" : "Responder"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
