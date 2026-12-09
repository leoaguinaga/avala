"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { AlertTriangle, Award, X } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/avala/status-badge";
import { cn } from "@/lib/utils";
import {
  certificateDetailAction,
  issueCertificatesAction,
  resendCertificateAction,
  revokeCertificateWithReasonAction,
} from "../actions";
import { Cell, DataTable, EmptyRow, ListCard, PanelGroup, PersonCell, Row } from "./panel-ui";
import { ACTION_HEADER, Checkbox } from "./payments-to-confirm";
import { RowMenu } from "./row-menu";
import type {
  CertificateDetail,
  CertificateState,
  IssuedRow,
  NotYetRow,
  ReadyRow,
} from "@/server/services/org-certificates.service";

/**
 * Certificados de la organización (Figma 07 · P8, P8b, P8d, P8e, P8i). Las cabeceras y columnas
 * se exportan para que el skeleton use las mismas.
 */

const DATE = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  day: "numeric",
  month: "short",
  year: "numeric",
});
/** «15 nov 2026». */
export const certDate = (d: Date | string) => DATE.format(new Date(d)).replace(/\./g, "");

const grade = (n: number | null) => (n == null ? "—" : `${n}/20`);

export function issueLabel(n: number) {
  if (n === 0) return "Emitir certificados";
  return n === 1 ? "Emitir 1 certificado" : `Emitir ${n} certificados`;
}

const studentHref = (r: { studentName: string }) =>
  `/panel/alumnos?q=${encodeURIComponent(r.studentName)}`;

/* ---------------------------------- Listos para emitir ---------------------------------- */

export const READY_COLS = {
  check: "w-6",
  student: "w-[340px]",
  course: "flex-1",
  grade: "w-[110px]",
  conditions: "w-[170px]",
  menu: "w-10 justify-end",
} as const;
export const READY_MIN_WIDTH = "min-w-[900px]";
export const READY_ASIDE = "Cumplen las condiciones de su curso";

export function ReadyHead({ checkbox }: { checkbox: React.ReactNode }) {
  return (
    <>
      <Cell head className={READY_COLS.check}>
        {checkbox}
      </Cell>
      <Cell head className={READY_COLS.student}>
        Alumno
      </Cell>
      <Cell head className={READY_COLS.course}>
        Curso
      </Cell>
      <Cell head className={READY_COLS.grade}>
        Nota final
      </Cell>
      <Cell head className={READY_COLS.conditions}>
        Condiciones
      </Cell>
      <Cell head className={READY_COLS.menu} />
    </>
  );
}

/** P8 · Listos para emitir: todos marcados de entrada; «Emitir N» abre la confirmación (P8i). */
export function ReadyToIssue({ rows, issuer }: { rows: ReadyRow[]; issuer: string }) {
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(rows.map((r) => r.enrollmentId)),
  );
  const [confirming, setConfirming] = useState<ReadyRow[] | null>(null);
  // Si cambian las filas (tras emitir), se conservan solo las que siguen.
  const [lastRows, setLastRows] = useState(rows);
  if (rows !== lastRows) {
    setLastRows(rows);
    setSelected(new Set(rows.map((r) => r.enrollmentId).filter((id) => selected.has(id))));
  }

  const chosen = rows.filter((r) => selected.has(r.enrollmentId));
  const all = chosen.length > 0 && chosen.length === rows.length;
  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <PanelGroup
      title="Listos para emitir"
      headerClassName={ACTION_HEADER}
      aside={rows.length > 0 ? READY_ASIDE : undefined}
      action={
        <Button disabled={chosen.length === 0} onClick={() => setConfirming(chosen)}>
          <Award aria-hidden className="size-4" />
          {issueLabel(chosen.length)}
        </Button>
      }
    >
      <DataTable
        minWidth={READY_MIN_WIDTH}
        head={
          <ReadyHead
            checkbox={
              <Checkbox
                label="Seleccionar todos"
                checked={all}
                indeterminate={chosen.length > 0}
                disabled={rows.length === 0}
                onChange={(on) =>
                  setSelected(on ? new Set(rows.map((r) => r.enrollmentId)) : new Set())
                }
              />
            }
          />
        }
      >
        {rows.length === 0 ? (
          <EmptyRow>Nadie más cumple las condiciones por ahora.</EmptyRow>
        ) : (
          rows.map((r) => (
            <Row key={r.enrollmentId} className={cn(selected.has(r.enrollmentId) && "bg-muted/70")}>
              <Cell className={READY_COLS.check}>
                <Checkbox
                  label={`Seleccionar a ${r.studentName}`}
                  checked={selected.has(r.enrollmentId)}
                  onChange={(on) => toggle(r.enrollmentId, on)}
                />
              </Cell>
              <Cell className={READY_COLS.student}>
                <PersonCell name={r.studentName} sub={r.studentDni} />
              </Cell>
              <Cell className={cn(READY_COLS.course, "text-foreground text-[14px]")}>
                <span className="truncate">{r.courseTitle}</span>
              </Cell>
              <Cell
                className={cn(
                  READY_COLS.grade,
                  "text-foreground font-mono text-[14px] font-medium",
                )}
              >
                {grade(r.grade)}
              </Cell>
              <Cell className={READY_COLS.conditions}>
                <StatusBadge tone="success" label={r.conditions} />
              </Cell>
              <Cell className={READY_COLS.menu}>
                <RowMenu
                  label={`Acciones de ${r.studentName}`}
                  items={[
                    { label: "Emitir certificado", onSelect: () => setConfirming([r]) },
                    { label: "Ver alumno", href: studentHref(r) },
                  ]}
                />
              </Cell>
            </Row>
          ))
        )}
      </DataTable>

      <IssueDialog targets={confirming} issuer={issuer} onClose={() => setConfirming(null)} />
    </PanelGroup>
  );
}

/** P8i · ¿Emitir N certificados? */
function IssueDialog({
  targets,
  issuer,
  onClose,
}: {
  targets: ReadyRow[] | null;
  issuer: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [last, setLast] = useState(targets);
  if (targets && targets !== last) setLast(targets);
  const list = targets ?? last ?? [];
  const [pending, start] = useTransition();
  const n = list.length;

  const issue = () =>
    start(async () => {
      try {
        const res = await issueCertificatesAction(list.map((r) => r.enrollmentId));
        if (res.done > 0) {
          toast.success(
            res.done === 1
              ? "Certificado emitido y enviado."
              : `${res.done} certificados emitidos.`,
          );
          onClose();
          router.refresh();
        }
        if (res.failed.length > 0) toast.error(res.failed[0].error);
      } catch {
        toast.error("No se pudo emitir. Vuelve a intentarlo.");
      }
    });

  return (
    <Dialog.Root open={targets !== null} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Backdrop />
        <Dialog.Popup className={CENTER_POPUP}>
          <DialogHead
            title={n === 1 ? "¿Emitir 1 certificado?" : `¿Emitir ${n} certificados?`}
            description="Cumplen las condiciones de su curso"
          />
          <PanelGroup title="Se emitirán">
            <ListCard className="max-h-[280px] overflow-y-auto py-1">
              {list.map((r) => (
                <div key={r.enrollmentId} className="flex flex-col gap-0.5 px-4 py-2.5">
                  <span className="text-foreground text-[15px] font-medium">{r.studentName}</span>
                  <span className="text-muted-foreground text-[14px]">
                    {r.courseTitle}
                    {r.grade != null ? ` · nota ${grade(r.grade)}` : ""}
                  </span>
                </div>
              ))}
            </ListCard>
          </PanelGroup>
          <p className="text-muted-foreground text-[12px] leading-[1.45] tracking-[0.01em]">
            Cada alumno recibe su certificado en PDF por correo, con su código y QR. Podrás
            revocarlo después indicando un motivo; quedará registrado en el historial.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-muted-foreground min-w-0 flex-1 text-[12px] tracking-[0.01em]">
              Emitido por {issuer}
            </p>
            <Dialog.Close render={<Button variant="secondary" />}>Cancelar</Dialog.Close>
            <Button onClick={issue} disabled={pending || n === 0}>
              {issueLabel(n)}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ---------------------------------- Aún no cumplen ---------------------------------- */

export const NOT_YET_COLS = {
  student: "w-[220px]",
  course: "flex-1",
  pending: "w-[250px]",
  state: "w-[118px]",
  action: "w-[124px] justify-end",
} as const;
export const NOT_YET_MIN_WIDTH = "min-w-[900px]";

export function NotYetHead() {
  return (
    <>
      <Cell head className={NOT_YET_COLS.student}>
        Alumno
      </Cell>
      <Cell head className={NOT_YET_COLS.course}>
        Curso
      </Cell>
      <Cell head className={NOT_YET_COLS.pending}>
        Falta
      </Cell>
      <Cell head className={NOT_YET_COLS.state}>
        Estado
      </Cell>
      <Cell head className={NOT_YET_COLS.action} />
    </>
  );
}

/** P8i (fondo) · Aún no cumplen: los más avanzados primero. Solo se muestra si hay alguno. */
export function NotYetGroup({ rows }: { rows: NotYetRow[] }) {
  return (
    <PanelGroup title="Aún no cumplen">
      <DataTable minWidth={NOT_YET_MIN_WIDTH} head={<NotYetHead />}>
        {rows.map((r) => (
          <Row key={r.enrollmentId}>
            <Cell className={NOT_YET_COLS.student}>
              <PersonCell name={r.studentName} sub={r.studentDni} />
            </Cell>
            <Cell className={cn(NOT_YET_COLS.course, "text-foreground text-[14px]")}>
              <span className="truncate">{r.courseTitle}</span>
            </Cell>
            <Cell className={cn(NOT_YET_COLS.pending, "text-foreground text-[14px]")}>
              <span className="truncate">{r.pending}</span>
            </Cell>
            <Cell className={NOT_YET_COLS.state}>
              <StatusBadge tone={r.state.tone} label={r.state.label} />
            </Cell>
            <Cell className={NOT_YET_COLS.action}>
              <Link href={studentHref(r)} className={buttonVariants({ variant: "secondary" })}>
                Ver alumno
              </Link>
            </Cell>
          </Row>
        ))}
      </DataTable>
    </PanelGroup>
  );
}

/* ---------------------------------- Emitidos ---------------------------------- */

export const ISSUED_COLS = {
  student: "w-[180px]",
  course: "flex-1",
  code: "w-[170px]",
  issued: "w-[130px]",
  state: "w-[120px]",
  action: "w-[148px] justify-end gap-2",
} as const;
export const ISSUED_MIN_WIDTH = "min-w-[960px]";

export function IssuedHead() {
  return (
    <>
      <Cell head className={ISSUED_COLS.student}>
        Alumno
      </Cell>
      <Cell head className={ISSUED_COLS.course}>
        Curso
      </Cell>
      <Cell head className={ISSUED_COLS.code}>
        Código
      </Cell>
      <Cell head className={ISSUED_COLS.issued}>
        Emitido
      </Cell>
      <Cell head className={ISSUED_COLS.state}>
        Estado
      </Cell>
      <Cell head className={ISSUED_COLS.action} />
    </>
  );
}

const STATE_BADGE: Record<
  CertificateState,
  { label: string; tone: "success" | "warning" | "danger" }
> = {
  VALID: { label: "Válido", tone: "success" },
  EXPIRED: { label: "Vencido", tone: "warning" },
  REVOKED: { label: "Revocado", tone: "danger" },
};

/** P8 «Emitidos recientes», P8e «N emitidos» y Revocados: con el detalle (P8d) y revocar (P8b). */
export function IssuedGroup({
  title,
  rows,
  empty,
}: {
  title: React.ReactNode;
  rows: IssuedRow[];
  empty: string;
}) {
  const router = useRouter();
  const [detail, setDetailCode] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<{
    code: string;
    detail?: CertificateDetail;
    error?: string;
  } | null>(null);
  const [, startLoad] = useTransition();
  // Abre el panel y pide el detalle e historial (P8d).
  const setDetail = (code: string | null) => {
    setDetailCode(code);
    if (!code) return;
    setLoaded({ code });
    startLoad(async () => {
      const res = await certificateDetailAction(code);
      setLoaded(res.ok ? { code, detail: res.detail } : { code, error: res.error });
    });
  };
  const [revoking, setRevoking] = useState<{ code: string; studentName: string } | null>(null);
  const [pending, start] = useTransition();

  const resend = (r: IssuedRow) =>
    start(async () => {
      const res = await resendCertificateAction(r.code);
      if (res.success) {
        toast.success(`Le reenviamos el certificado a ${r.studentName}.`);
        router.refresh();
      } else toast.error(res.error);
    });

  return (
    <PanelGroup title={title}>
      <DataTable minWidth={ISSUED_MIN_WIDTH} head={<IssuedHead />}>
        {rows.length === 0 ? (
          <EmptyRow>{empty}</EmptyRow>
        ) : (
          rows.map((r) => (
            <Row key={r.id}>
              <Cell className={ISSUED_COLS.student}>
                <button
                  type="button"
                  onClick={() => setDetail(r.code)}
                  className="focus-visible:ring-ring min-w-0 rounded-[4px] text-left hover:underline focus-visible:outline-none focus-visible:ring-2"
                >
                  <PersonCell name={r.studentName} sub={r.studentDni} />
                </button>
              </Cell>
              <Cell className={cn(ISSUED_COLS.course, "text-foreground text-[14px]")}>
                <span className="truncate">{r.courseTitle}</span>
              </Cell>
              <Cell className={cn(ISSUED_COLS.code, "text-foreground font-mono text-[13px]")}>
                {r.code}
              </Cell>
              <Cell className={cn(ISSUED_COLS.issued, "text-foreground text-[14px]")}>
                {certDate(r.issuedAt)}
              </Cell>
              <Cell className={ISSUED_COLS.state}>
                <StatusBadge {...STATE_BADGE[r.state]} />
              </Cell>
              <Cell className={ISSUED_COLS.action}>
                {r.state === "REVOKED" ? (
                  <button
                    type="button"
                    onClick={() => setDetail(r.code)}
                    className="text-link mr-auto text-[13px] hover:underline"
                  >
                    ver motivo
                  </button>
                ) : (
                  <>
                    <Button variant="secondary" disabled={pending} onClick={() => resend(r)}>
                      Reenviar
                    </Button>
                    <RowMenu
                      label={`Acciones del certificado ${r.code}`}
                      items={[
                        { label: "Ver detalle", onSelect: () => setDetail(r.code) },
                        { label: "Descargar PDF", href: pdfHref(r.code) },
                        {
                          label: "Revocar…",
                          danger: true,
                          onSelect: () => setRevoking({ code: r.code, studentName: r.studentName }),
                        },
                      ]}
                    />
                  </>
                )}
              </Cell>
            </Row>
          ))
        )}
      </DataTable>

      <CertificateSheet
        code={detail}
        loaded={loaded}
        onClose={() => setDetail(null)}
        onRevoke={(d) => {
          setDetail(null);
          setRevoking({ code: d.code, studentName: d.studentName });
        }}
      />
      <RevokeDialog target={revoking} onClose={() => setRevoking(null)} />
    </PanelGroup>
  );
}

const pdfHref = (code: string) => `/api/v1/public/certificates/${encodeURIComponent(code)}/pdf`;

/* ---------------------------------- P8d · Detalle ---------------------------------- */

function stateText(d: CertificateDetail) {
  if (d.state === "REVOKED") return `Revocado el ${certDate(d.revokedAt ?? d.issuedAt)}`;
  if (d.state === "EXPIRED") return `Venció el ${certDate(d.expiresAt ?? d.issuedAt)}`;
  return d.expiresAt ? `Válido hasta el ${certDate(d.expiresAt)}` : "Válido";
}

function KeyValues({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <ListCard className="py-1">
      {rows.map(([k, v]) => (
        <div key={k} className="flex min-h-9 items-start gap-4 px-4 py-2">
          <span className="text-muted-foreground w-[120px] shrink-0 text-[14px] leading-[1.45]">
            {k}
          </span>
          <span className="text-foreground min-w-0 flex-1 text-[14px] font-medium leading-[1.45]">
            {v}
          </span>
        </div>
      ))}
    </ListCard>
  );
}

function CertificateSheet({
  code,
  loaded,
  onClose,
  onRevoke,
}: {
  code: string | null;
  loaded: { code: string; detail?: CertificateDetail; error?: string } | null;
  onClose: () => void;
  onRevoke: (d: CertificateDetail) => void;
}) {
  const loadedFor = loaded?.code ?? null;
  const d = loaded?.detail ?? null;
  const error = loaded?.error ?? null;

  return (
    <Dialog.Root open={code !== null} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Backdrop />
        <Dialog.Popup className="bg-card fixed inset-y-2 right-2 z-50 flex w-[calc(100%-1rem)] max-w-[500px] flex-col gap-5 overflow-y-auto rounded-[var(--radius-lg)] p-7 shadow-[0_24px_64px_rgba(28,28,26,0.24)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-[ending-style]:translate-x-8 data-[starting-style]:translate-x-8 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 sm:inset-y-4 sm:right-4">
          <DialogHead
            title={code ?? loadedFor ?? ""}
            description={d ? `${d.studentName} · ${d.courseTitle}` : error ? error : "Cargando…"}
            mono
          />
          {d && (
            <>
              <PanelGroup title="Vista previa del certificado">
                <ListCard className="flex flex-col gap-4 p-4">
                  <span className="border-border flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-[14px] font-medium">
                    <span
                      aria-hidden
                      className="size-3.5 rounded-[4px]"
                      style={{ background: d.org.accentColor }}
                    />
                    {d.org.name}
                  </span>
                  <div className="bg-muted border-border rounded-[var(--radius-md)] border px-[5px] pb-[5px]">
                    <p className="flex items-center gap-2 px-2.5 py-2.5 text-[14px] font-medium">
                      <span
                        aria-hidden
                        className="size-3.5 rounded-[4px]"
                        style={{ background: d.org.accentColor }}
                      />
                      Certificado de aprobación
                    </p>
                    <div className="bg-card border-border rounded-[var(--radius-sm)] border px-4 py-3">
                      <p
                        className={cn(
                          "text-[22px] font-light leading-[1.2] tracking-[-0.01em]",
                          d.state === "REVOKED" && "text-muted-foreground line-through",
                        )}
                      >
                        {d.studentName}
                      </p>
                      <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
                        {d.courseTitle}
                      </p>
                    </div>
                  </div>
                  <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
                    Código {d.code} · {d.verifyUrl}
                  </p>
                </ListCard>
              </PanelGroup>

              <PanelGroup title="Datos">
                <KeyValues
                  rows={[
                    ["Estado", stateText(d)],
                    ...(d.state === "REVOKED" && d.revocationReason
                      ? ([["Motivo", d.revocationReason]] as [string, string][])
                      : []),
                    ["Nota final", grade(d.grade)],
                    ["Firmantes", d.signers.length > 0 ? d.signers.join(", ") : "Sin firmantes"],
                  ]}
                />
              </PanelGroup>

              <PanelGroup title="Historial">
                <KeyValues rows={d.history.map((h) => [certDate(h.at), h.text])} />
              </PanelGroup>

              <div className="mt-auto flex flex-col gap-4 pt-2">
                {d.state !== "REVOKED" && (
                  <p className="text-muted-foreground text-[12px] leading-[1.45] tracking-[0.01em]">
                    Para revocarlo se pide un motivo. El certificado revocado sigue en la página de
                    verificación, marcado como revocado.
                  </p>
                )}
                <div
                  className={cn(
                    "grid gap-3",
                    d.state === "REVOKED" ? "grid-cols-1" : "grid-cols-2",
                  )}
                >
                  {d.state !== "REVOKED" && (
                    <Button variant="secondary" onClick={() => onRevoke(d)}>
                      Revocar…
                    </Button>
                  )}
                  {d.state !== "REVOKED" && (
                    <a
                      href={pdfHref(d.code)}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonVariants()}
                    >
                      Descargar PDF
                    </a>
                  )}
                  {d.state === "REVOKED" && (
                    <Dialog.Close render={<Button variant="secondary" />}>Cerrar</Dialog.Close>
                  )}
                </div>
              </div>
            </>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ---------------------------------- P8b · Revocar ---------------------------------- */

const MIN_REASON = 8;

function RevokeDialog({
  target,
  onClose,
}: {
  target: { code: string; studentName: string } | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [last, setLast] = useState(target);
  const [reason, setReason] = useState("");
  if (target && target !== last) {
    setLast(target);
    setReason("");
  }
  const t = target ?? last;
  const [pending, start] = useTransition();
  const valid = reason.trim().length >= MIN_REASON;

  const revoke = () =>
    start(async () => {
      if (!t) return;
      const res = await revokeCertificateWithReasonAction(t.code, reason.trim());
      if (res.success) {
        toast.success(`Certificado ${t.code} revocado.`);
        onClose();
        router.refresh();
      } else toast.error(res.error);
    });

  return (
    <Dialog.Root open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Backdrop />
        <Dialog.Popup className={cn(CENTER_POPUP, "max-w-[440px] gap-4 p-6")}>
          <span className="bg-danger/10 text-danger flex size-11 items-center justify-center rounded-full">
            <AlertTriangle aria-hidden className="size-5" />
          </span>
          <Dialog.Title className="text-foreground text-[18px] font-medium leading-[1.3]">
            ¿Revocar el certificado {t?.code} de {t?.studentName}?
          </Dialog.Title>
          <Dialog.Description className="text-muted-foreground text-[14px] leading-[1.45]">
            La verificación pública mostrará «Revocado» desde ahora y el alumno recibirá un correo.
            No se puede deshacer.
          </Dialog.Description>
          <div className="flex flex-col gap-2">
            <label htmlFor="revocar-motivo" className="text-foreground text-[14px] font-medium">
              Motivo (obligatorio)
            </label>
            <input
              id="revocar-motivo"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ej.: documento de identidad no coincide"
              className="bg-popover border-input text-foreground placeholder:text-muted-foreground focus-visible:ring-ring h-11 rounded-[var(--radius-sm)] border px-3 text-[15px] outline-none focus-visible:ring-2"
            />
            <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
              Se guarda en el historial; el alumno no lo ve.
            </p>
          </div>
          <div className="flex justify-end gap-3">
            <Dialog.Close render={<Button variant="secondary" />}>Cancelar</Dialog.Close>
            <Button variant="destructive" onClick={revoke} disabled={!valid || pending}>
              Revocar certificado
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ---------------------------------- Piezas de diálogo ---------------------------------- */

const CENTER_POPUP =
  "bg-card fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-[var(--radius-lg)] p-7 shadow-[0_24px_64px_rgba(28,28,26,0.24)] transition-[transform,opacity] duration-200 data-[ending-style]:scale-[0.98] data-[starting-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0";

function Backdrop() {
  return (
    <Dialog.Backdrop className="fixed inset-0 z-50 bg-[rgba(28,28,26,0.32)] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
  );
}

function DialogHead({
  title,
  description,
  mono,
}: {
  title: string;
  description: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Dialog.Title
          className={cn(
            "text-foreground font-light leading-[1.1] tracking-[-0.02em]",
            mono ? "text-[28px]" : "text-[30px]",
          )}
        >
          {title}
        </Dialog.Title>
        <Dialog.Description className="text-muted-foreground text-[14px] leading-[1.45]">
          {description}
        </Dialog.Description>
      </div>
      <Dialog.Close
        aria-label="Cerrar"
        className="text-foreground hover:bg-accent flex size-10 items-center justify-center rounded-[var(--radius-sm)]"
      >
        <X aria-hidden className="size-5" />
      </Dialog.Close>
    </div>
  );
}
