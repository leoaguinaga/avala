"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { CircleCheck, CircleHelp } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/avala/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { BadgeBone, Bone, InlineBone, TextBone, widthAt } from "@/components/ui/skeleton";
import { AVALA_SUPPORT, QUICK_GUIDES } from "@/lib/avala-support";
import { cn } from "@/lib/utils";
import type { HelpOwner, HelpStatus } from "@/server/services/org-help.service";
import { answerTicketAction } from "../actions";
import { closeTicketAction } from "../org-actions";
import { Backdrop, DialogHead, SHEET_POPUP } from "./dialog-parts";
import {
  Cell,
  DataTable,
  EmptyRow,
  Eyebrow,
  LinkTabs,
  ListCard,
  PageTitle,
  PanelGroup,
} from "./panel-ui";
import { RowMenu } from "./row-menu";

/**
 * P17 · Ayuda de la organización (Figma 07): consultas de alumnos con la hoja de respuesta (P17r) y
 * «Soporte de Avala» (P17s). Con `tickets = null` es su propio skeleton.
 */

export interface OrgHelpTicket {
  id: string;
  studentName: string;
  courseTitle: string;
  subject: string;
  message: string;
  owner: HelpOwner;
  received: string;
  status: HelpStatus;
  answer: string | null;
  categoryLabel: string;
  enrollmentText: string | null;
  groupText: string | null;
  tip: string | null;
  canAnswer: boolean;
}

const STATUS = {
  open: { label: "Abierta", tone: "warning" },
  answered: { label: "Respondida", tone: "info" },
  closed: { label: "Cerrada", tone: "neutral" },
} as const;

const COLS = {
  student: "w-[220px]",
  subject: "flex-1",
  owner: "w-[120px]",
  received: "w-[120px]",
  state: "w-[120px]",
  menu: "w-10 justify-end",
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const TYPICAL_ROWS = 4;

export function OrgHelpView({
  support,
  tickets,
  ticketsHint,
  orgName,
}: {
  support: boolean;
  tickets: OrgHelpTicket[] | null;
  /** Skeleton: consultas listadas y abiertas (lo sabe el marco). */
  ticketsHint?: { total: number; open: number };
  orgName: string | null;
}) {
  const open = tickets ? tickets.filter((t) => t.status === "open").length : ticketsHint?.open;
  return (
    <>
      <div className="flex flex-col gap-1">
        <Eyebrow>{orgName ?? <InlineBone w="8em" />}</Eyebrow>
        <PageTitle>Ayuda</PageTitle>
      </div>
      <LinkTabs
        label="Ayuda"
        items={[
          {
            href: "/panel/ayuda",
            label: "Consultas de alumnos",
            icon: CircleCheck,
            count: support ? undefined : (open ?? <InlineBone w="0.8em" />),
            active: !support,
          },
          {
            href: "/panel/ayuda?vista=soporte",
            label: "Soporte de Avala",
            icon: CircleHelp,
            active: support,
          },
        ]}
      />
      {support ? (
        <SupportView />
      ) : (
        <TicketsTable tickets={tickets} rowsHint={ticketsHint?.total} open={open} />
      )}
    </>
  );
}

function TicketsTable({
  tickets,
  rowsHint,
  open,
}: {
  tickets: OrgHelpTicket[] | null;
  rowsHint?: number;
  open?: number;
}) {
  const [current, setCurrent] = useState<string | null>(null);
  const ticket = tickets?.find((t) => t.id === current) ?? null;
  return (
    <PanelGroup
      title={
        open !== undefined ? (
          `${open} ${open === 1 ? "abierta" : "abiertas"}`
        ) : (
          <InlineBone w="5em" />
        )
      }
      aside={
        <span className="hidden md:inline">
          Las de contenido las atiende el docente del curso; pagos y certificados, la organización
        </span>
      }
    >
      <DataTable
        minWidth="min-w-[860px]"
        head={
          <>
            <Cell head className={COLS.student}>
              Alumno
            </Cell>
            <Cell head className={COLS.subject}>
              Consulta
            </Cell>
            <Cell head className={COLS.owner}>
              Atiende
            </Cell>
            <Cell head className={COLS.received}>
              Recibida
            </Cell>
            <Cell head className={COLS.state}>
              Estado
            </Cell>
            <Cell head className={COLS.menu} />
          </>
        }
      >
        {tickets === null && rowsHint !== 0 ? (
          range(rowsHint ?? TYPICAL_ROWS).map((i) => (
            <div key={i} role="row" className="flex min-h-[58px] items-center gap-3 px-4 py-2">
              <span className={cn(COLS.student, "flex min-w-0 flex-col gap-0.5 leading-[1.3]")}>
                <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
                <TextBone className="font-mono text-[12px]" w="80%" />
              </span>
              <span className={cn(COLS.subject, "min-w-0 text-[14px]")}>
                <TextBone w={widthAt(i + 1, 2)} />
              </span>
              <span className={cn(COLS.owner, "text-[14px]")}>
                <TextBone w="6em" />
              </span>
              <span className={cn(COLS.received, "text-[14px]")}>
                <TextBone w="4.5em" />
              </span>
              <span className={COLS.state}>
                <BadgeBone w="w-[76px]" />
              </span>
              <span className={cn(COLS.menu, "flex")}>
                <Bone className="size-10 rounded-[var(--radius-sm)]" />
              </span>
            </div>
          ))
        ) : !tickets || tickets.length === 0 ? (
          <EmptyRow>Tus alumnos no tienen consultas.</EmptyRow>
        ) : (
          tickets.map((t) => (
            <div
              key={t.id}
              role="row"
              className="hover:bg-muted/60 flex min-h-[58px] items-center gap-3 px-4 py-2 transition-colors"
            >
              <button
                type="button"
                onClick={() => setCurrent(t.id)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <span
                  className={cn(
                    COLS.student,
                    "flex min-w-0 shrink-0 flex-col gap-0.5 leading-[1.3]",
                  )}
                >
                  <span className="text-foreground truncate text-[14px] font-medium">
                    {t.studentName}
                  </span>
                  <span className="text-muted-foreground truncate font-mono text-[12px]">
                    {t.courseTitle}
                  </span>
                </span>
                <span className={cn(COLS.subject, "text-foreground min-w-0 truncate text-[14px]")}>
                  {t.subject}
                </span>
                <span className={cn(COLS.owner, "text-foreground shrink-0 text-[14px]")}>
                  {t.owner === "teacher" ? "Docente" : "Organización"}
                </span>
                <span className={cn(COLS.received, "text-foreground shrink-0 text-[14px]")}>
                  {t.received}
                </span>
                <span className={cn(COLS.state, "shrink-0")}>
                  <StatusBadge {...STATUS[t.status]} />
                </span>
              </button>
              <span className={cn(COLS.menu, "flex")}>
                <RowMenu
                  label={`Acciones de la consulta de ${t.studentName}`}
                  items={[
                    {
                      label: t.canAnswer ? "Responder" : "Ver consulta",
                      onSelect: () => setCurrent(t.id),
                    },
                  ]}
                />
              </span>
            </div>
          ))
        )}
      </DataTable>
      <TicketSheet key={current ?? "cerrado"} ticket={ticket} onClose={() => setCurrent(null)} />
    </PanelGroup>
  );
}

function TicketSheet({ ticket, onClose }: { ticket: OrgHelpTicket | null; onClose: () => void }) {
  const router = useRouter();
  const [answer, setAnswer] = useState("");
  const [pending, start] = useTransition();
  const done = ticket?.status !== "open";

  function respond() {
    if (!ticket) return;
    const text = answer.trim();
    if (text.length < 2) {
      toast.error("Escribe tu respuesta");
      return;
    }
    start(async () => {
      const r = await answerTicketAction(ticket.id, text);
      if (!r.success) {
        toast.error(r.error);
        return;
      }
      toast.success("Respondiste la consulta");
      onClose();
      router.refresh();
    });
  }

  function close() {
    if (!ticket) return;
    start(async () => {
      const r = await closeTicketAction(ticket.id);
      if (!r.success) {
        toast.error(r.error);
        return;
      }
      toast.success("Marcaste la consulta como resuelta");
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog.Root
      open={ticket !== null}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <Dialog.Portal>
        <Backdrop />
        <Dialog.Popup className={SHEET_POPUP}>
          {ticket && (
            <>
              <DialogHead
                title={ticket.subject}
                description={`${ticket.studentName} · ${ticket.courseTitle} · ${ticket.received}`}
              />
              <PanelGroup title="Mensaje del alumno">
                <ListCard className="text-foreground whitespace-pre-line p-4 text-[14px] leading-[1.45]">
                  {ticket.message}
                </ListCard>
              </PanelGroup>
              <PanelGroup title="Contexto">
                <ListCard className="py-1">
                  <dl className="flex flex-col">
                    {(
                      [
                        ["Categoría", ticket.categoryLabel],
                        ["Matrícula", ticket.enrollmentText],
                        ["Grupo", ticket.groupText],
                      ] as const
                    )
                      .filter(([, v]) => v)
                      .map(([k, v]) => (
                        <div key={k} className="flex gap-4 px-4 py-2 text-[14px] leading-[1.45]">
                          <dt className="text-muted-foreground w-[96px] shrink-0">{k}</dt>
                          <dd className="text-foreground font-medium">{v}</dd>
                        </div>
                      ))}
                  </dl>
                </ListCard>
              </PanelGroup>

              {ticket.answer ? (
                <PanelGroup title="Respuesta enviada">
                  <ListCard className="text-foreground whitespace-pre-line p-4 text-[14px] leading-[1.45]">
                    {ticket.answer}
                  </ListCard>
                </PanelGroup>
              ) : ticket.canAnswer && !done ? (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="ticket-answer"
                    className="text-foreground text-[14px] font-medium"
                  >
                    Tu respuesta
                  </label>
                  <textarea
                    id="ticket-answer"
                    rows={3}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    className="bg-popover border-input focus-visible:ring-ring min-h-11 w-full resize-y rounded-[var(--radius-sm)] border px-3 py-2.5 text-[15px] leading-[1.45] outline-none focus-visible:ring-2"
                  />
                  <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
                    Le llega por correo y la ve en su mesa de ayuda.
                  </p>
                </div>
              ) : !ticket.canAnswer ? (
                <p className="text-muted-foreground text-[14px]">
                  Es una consulta de contenido: la responde el docente del curso.
                </p>
              ) : null}

              <div className="mt-auto flex flex-col gap-3">
                {ticket.tip && (
                  <p className="text-muted-foreground text-[12px] leading-[1.45] tracking-[0.01em]">
                    {ticket.tip}
                  </p>
                )}
                {ticket.canAnswer && !done && (
                  <div className="grid grid-cols-2 gap-3">
                    <Button variant="secondary" disabled={pending} onClick={close}>
                      Marcar como resuelta
                    </Button>
                    <Button disabled={pending} onClick={respond}>
                      {pending ? "Enviando…" : "Responder"}
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** P17s · Soporte de Avala: estático (no espera a la BD). */
export function SupportView() {
  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <PanelGroup title="Guías rápidas" className="min-w-0 lg:flex-1">
        <ListCard className="flex flex-col py-1">
          {QUICK_GUIDES.map((g) => (
            <Link
              key={g.title}
              href={g.href}
              className="hover:bg-muted/60 flex min-h-16 items-center gap-3 px-4 py-2 transition-colors"
            >
              <span className="flex min-w-0 flex-1 flex-col leading-[1.45]">
                <span className="text-foreground truncate text-[14px] font-medium">{g.title}</span>
                <span className="text-muted-foreground truncate text-[14px]">{g.detail}</span>
              </span>
              <span className="text-muted-foreground shrink-0 text-[14px]">Abrir ›</span>
            </Link>
          ))}
        </ListCard>
      </PanelGroup>
      <div className="flex flex-col gap-4 lg:w-[340px] lg:shrink-0">
        <PanelGroup title="Hablar con Avala">
          <ListCard className="flex flex-col gap-4 p-4 text-[14px] leading-[1.45]">
            {(
              [
                ["WhatsApp", `${AVALA_SUPPORT.whatsapp} · ${AVALA_SUPPORT.hours}`],
                ["Correo", `${AVALA_SUPPORT.email} · ${AVALA_SUPPORT.emailNote}`],
                ["Tu plan", AVALA_SUPPORT.plan],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <span className="text-muted-foreground">{k}</span>
                <span className="text-foreground font-medium">{v}</span>
              </div>
            ))}
          </ListCard>
        </PanelGroup>
        <a
          href={AVALA_SUPPORT.whatsappHref}
          target="_blank"
          rel="noreferrer"
          className={cn(buttonVariants({ size: "lg" }), "w-full")}
        >
          Escribir por WhatsApp
        </a>
        <p className="text-muted-foreground text-[12px] leading-[1.45] tracking-[0.01em]">
          Este soporte es para tu equipo. Las consultas de tus alumnos llegan a la pestaña anterior.
        </p>
      </div>
    </div>
  );
}
