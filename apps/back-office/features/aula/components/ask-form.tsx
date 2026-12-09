"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { askQuestionAction } from "../actions";
import type { HelpData, QuestionTopic } from "../types";

const TOPICS: { key: QuestionTopic; label: string; hint: string }[] = [
  { key: "CONTENT", label: "Contenido del curso", hint: "Responde tu docente." },
  { key: "PAYMENT", label: "Pago o matrícula", hint: "Responde la organización." },
  { key: "CERTIFICATE", label: "Certificado", hint: "Responde la organización." },
  { key: "OTHER", label: "Otro", hint: "Responde la organización del curso." },
];

const field =
  "border-input bg-popover text-foreground placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-[var(--radius-sm)] border px-3 text-[14px] outline-none focus-visible:ring-2";

/** Preguntar (A17): curso + tema. Va a la organización del curso; el contenido también a su docente. */
export function AskForm({
  courses,
}: {
  /** null mientras carga: el mismo formulario, deshabilitado y sin cursos (skeleton 1:1). */
  courses: HelpData["courses"] | null;
}) {
  const loading = courses === null;
  const router = useRouter();
  const [course, setCourse] = useState(courses?.[0]?.slug ?? "");
  const [topic, setTopic] = useState<QuestionTopic>("CONTENT");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  if (courses?.length === 0) {
    return (
      <p className="text-muted-foreground p-4 text-[14px] leading-[1.45]">
        Cuando estés matriculado en un curso podrás preguntar aquí a tu docente o a la organización.
        Para tu cuenta, escribe a Soporte de Avala desde Mi cuenta · Obtener ayuda.
      </p>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await askQuestionAction({ courseSlug: course, topic, subject, message });
          if (!res.success) return void toast.error(res.error);
          toast.success("Enviamos tu pregunta. Te avisaremos cuando respondan.");
          setSubject("");
          setMessage("");
          router.refresh();
        });
      }}
      className="flex flex-col gap-4 p-4"
      aria-busy={loading || undefined}
      inert={loading}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-foreground text-[13px] font-medium">Curso</span>
        <select
          value={course}
          onChange={(e) => setCourse(e.target.value)}
          className={cn(field, "h-10")}
        >
          {loading && <option value="" />}
          {courses?.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.title} · {c.orgName}
            </option>
          ))}
        </select>
      </label>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-foreground pb-1.5 text-[13px] font-medium">Tema</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {TOPICS.map((t) => (
            <label
              key={t.key}
              className={cn(
                "flex cursor-pointer flex-col gap-0.5 rounded-[var(--radius-sm)] border px-3 py-2 transition-colors",
                topic === t.key ? "border-foreground" : "border-border hover:border-foreground/40",
              )}
            >
              <input
                type="radio"
                name="tema"
                value={t.key}
                checked={topic === t.key}
                onChange={() => setTopic(t.key)}
                className="sr-only"
              />
              <span className="text-foreground text-[14px] font-medium">{t.label}</span>
              <span className="text-muted-foreground text-[12px]">{t.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-foreground text-[13px] font-medium">Asunto</span>
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          maxLength={140}
          placeholder="Ej.: No entiendo el cálculo de la pregunta 3"
          className={cn(field, "h-10")}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-foreground text-[13px] font-medium">Tu pregunta</span>
        <textarea
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={4000}
          className={cn(field, "py-2 leading-[1.45]")}
        />
      </label>
      <div>
        <Button
          type="submit"
          disabled={pending || subject.trim().length < 5 || message.trim().length < 10}
        >
          {pending ? "Enviando…" : "Enviar pregunta"}
        </Button>
      </div>
    </form>
  );
}
