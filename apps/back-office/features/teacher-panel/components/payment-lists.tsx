"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/avala/status-badge";
import { ago, monthName, shortDate, soles, whenText } from "@/lib/panel-format";
import { cn } from "@/lib/utils";
import {
  confirmPaymentsAction,
  extendReservationAction,
  remindReservationAction,
} from "../actions";
import { Cell, DataTable, EmptyRow, PanelGroup, PersonCell, Row } from "./panel-ui";
import { ACTION_HEADER } from "./payments-to-confirm";
import { RowMenu } from "./row-menu";
import type {
  ConfirmedTabData,
  PaymentRow,
  ReservationRow,
} from "@/server/services/payments.service";

/**
 * Tablas de Pagos (Figma 07 · P10 y P13) además de «Pagos por confirmar»: reservas sin comprobante,
 * observados, confirmados con su recibo y reservas vencidas. Sus skeletons usan las mismas cabeceras.
 */

/* --------------------------------- Reservas --------------------------------- */

export const RESERVATION_COLS = {
  student: "flex-1",
  course: "w-[272px]",
  due: "w-[180px]",
  action: "w-[136px] justify-end",
} as const;
export const RESERVATIONS_MIN_WIDTH = "min-w-[720px]";

export function ReservationsHead() {
  return (
    <>
      <Cell head className={RESERVATION_COLS.student}>
        Alumno
      </Cell>
      <Cell head className={RESERVATION_COLS.course}>
        Curso
      </Cell>
      <Cell head className={RESERVATION_COLS.due}>
        Reserva
      </Cell>
      <Cell head className={RESERVATION_COLS.action} />
    </>
  );
}

function dueLabel(r: ReservationRow, now: Date) {
  if (!r.reservedUntil) return "Sin fecha";
  const when = whenText(r.reservedUntil, now);
  return r.expired ? `Venció ${when}` : `Vence ${when}`;
}

function ReservationRows({
  rows,
  now,
  empty,
}: {
  rows: ReservationRow[];
  now: Date;
  empty: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const act = (fn: () => Promise<{ success: boolean; error?: string }>, ok: string) =>
    start(async () => {
      const res = await fn();
      if (res.success) {
        toast.success(ok);
        router.refresh();
      } else toast.error(res.error ?? "No se pudo guardar");
    });

  if (rows.length === 0) return <EmptyRow>{empty}</EmptyRow>;
  return rows.map((r) => (
    <Row key={r.id}>
      <Cell className={RESERVATION_COLS.student}>
        <PersonCell name={r.studentName} sub={r.studentDni} />
      </Cell>
      <Cell className={cn(RESERVATION_COLS.course, "text-foreground text-[14px]")}>
        <span className="truncate">{r.courseTitle}</span>
      </Cell>
      <Cell className={cn(RESERVATION_COLS.due, "text-foreground text-[14px]")}>
        {dueLabel(r, now)}
      </Cell>
      <Cell className={RESERVATION_COLS.action}>
        {r.expired ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => act(() => extendReservationAction(r.id), "Reserva extendida 48 h.")}
          >
            Extender 48 h
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() =>
              act(() => remindReservationAction(r.id), `Le recordamos a ${r.studentName}.`)
            }
          >
            Recordar
          </Button>
        )}
      </Cell>
    </Row>
  ));
}

/** P10 · Reservas sin comprobante: las vigentes se recuerdan; las vencidas se extienden 48 h. */
export function ReservationsGroup({
  rows,
  count,
  now,
}: {
  rows: ReservationRow[];
  count: number;
  now: Date;
}) {
  return (
    <PanelGroup
      title="Reservas sin comprobante"
      headerClassName={ACTION_HEADER}
      aside={count > 0 ? `${count}` : undefined}
      action={
        <Link
          href="/panel/pagos?estado=vencidos"
          className={buttonVariants({ variant: "secondary" })}
        >
          Ver vencidas
        </Link>
      }
    >
      <DataTable minWidth={RESERVATIONS_MIN_WIDTH} head={<ReservationsHead />}>
        <ReservationRows rows={rows} now={now} empty="Todas las reservas tienen comprobante." />
      </DataTable>
    </PanelGroup>
  );
}

/** Pestaña Vencidos: reservas de 48 h que pasaron sin comprobante. */
export function ExpiredGroup({
  rows,
  count,
  now,
}: {
  rows: ReservationRow[];
  count: number;
  now: Date;
}) {
  return (
    <PanelGroup title="Reservas vencidas" aside={count > 0 ? `${count}` : undefined}>
      <DataTable minWidth={RESERVATIONS_MIN_WIDTH} head={<ReservationsHead />}>
        <ReservationRows rows={rows} now={now} empty="No hay reservas vencidas." />
      </DataTable>
    </PanelGroup>
  );
}

/* --------------------------------- Observados --------------------------------- */

export const OBSERVED_COLS = {
  student: "w-[220px]",
  course: "w-[220px]",
  reason: "flex-1",
  when: "w-[120px]",
  state: "w-[104px]",
  menu: "w-10 justify-end",
} as const;
export const OBSERVED_MIN_WIDTH = "min-w-[900px]";

export function ObservedHead() {
  return (
    <>
      <Cell head className={OBSERVED_COLS.student}>
        Alumno
      </Cell>
      <Cell head className={OBSERVED_COLS.course}>
        Curso
      </Cell>
      <Cell head className={OBSERVED_COLS.reason}>
        Motivo
      </Cell>
      <Cell head className={OBSERVED_COLS.when}>
        Observado
      </Cell>
      <Cell head className={OBSERVED_COLS.state}>
        Estado
      </Cell>
      <Cell head className={OBSERVED_COLS.menu} />
    </>
  );
}

/** Pestaña Observados: esperan un nuevo comprobante del alumno. */
export function ObservedGroup({ rows, now }: { rows: PaymentRow[]; now: Date }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const confirm = (id: string) =>
    start(async () => {
      const res = await confirmPaymentsAction([id]);
      if (res.done > 0) {
        toast.success("Pago confirmado.");
        router.refresh();
      } else toast.error(res.failed[0]?.error ?? "No se pudo confirmar");
    });

  return (
    <PanelGroup
      title="Esperando un nuevo comprobante"
      aside={rows.length > 0 ? `${rows.length}` : undefined}
    >
      <DataTable minWidth={OBSERVED_MIN_WIDTH} head={<ObservedHead />}>
        {rows.length === 0 ? (
          <EmptyRow>No hay pagos observados.</EmptyRow>
        ) : (
          rows.map((r) => (
            <Row key={r.id}>
              <Cell className={OBSERVED_COLS.student}>
                <PersonCell name={r.studentName} sub={r.studentDni} />
              </Cell>
              <Cell className={cn(OBSERVED_COLS.course, "text-foreground text-[14px]")}>
                <span className="truncate">{r.courseTitle}</span>
              </Cell>
              <Cell className={cn(OBSERVED_COLS.reason, "text-foreground text-[14px]")}>
                <span className="truncate" title={r.observedReason ?? undefined}>
                  {r.observedReason ?? "—"}
                </span>
              </Cell>
              <Cell className={cn(OBSERVED_COLS.when, "text-muted-foreground text-[14px]")}>
                {ago(r.updatedAt, now)}
              </Cell>
              <Cell className={OBSERVED_COLS.state}>
                <StatusBadge label="Observado" tone="danger" />
              </Cell>
              <Cell className={OBSERVED_COLS.menu}>
                <RowMenu
                  label={`Acciones del pago de ${r.studentName}`}
                  items={[
                    ...(r.receiptUrl ? [{ label: "Ver comprobante", href: r.receiptUrl }] : []),
                    {
                      label: "Confirmar de todos modos",
                      onSelect: () => confirm(r.id),
                      disabled: pending,
                    },
                  ]}
                />
              </Cell>
            </Row>
          ))
        )}
      </DataTable>
    </PanelGroup>
  );
}

/* --------------------------------- Confirmados --------------------------------- */

export const CONFIRMED_COLS = {
  student: "w-[220px]",
  course: "flex-1",
  amount: "w-[96px] justify-end",
  method: "w-[210px]",
  receipt: "w-[150px]",
  menu: "w-10 justify-end",
} as const;
export const CONFIRMED_MIN_WIDTH = "min-w-[900px]";

export function ConfirmedHead() {
  return (
    <>
      <Cell head className={CONFIRMED_COLS.student}>
        Alumno
      </Cell>
      <Cell head className={CONFIRMED_COLS.course}>
        Curso
      </Cell>
      <Cell head className={CONFIRMED_COLS.amount}>
        Monto
      </Cell>
      <Cell head className={CONFIRMED_COLS.method}>
        Método
      </Cell>
      <Cell head className={CONFIRMED_COLS.receipt}>
        Recibo
      </Cell>
      <Cell head className={CONFIRMED_COLS.menu} />
    </>
  );
}

export function confirmedTitle(monthStart: Date) {
  return `Confirmados en ${monthName(monthStart)}`;
}

export function confirmedAside(count: number, total: number) {
  return `${count === 1 ? "1 pago" : `${count} pagos`} · ${soles(total)}`;
}

/** P13 · Confirmados del mes, con su recibo interno. */
export function ConfirmedGroup({ data }: { data: ConfirmedTabData }) {
  return (
    <PanelGroup
      title={confirmedTitle(data.monthStart)}
      aside={confirmedAside(data.count, data.total)}
    >
      <DataTable minWidth={CONFIRMED_MIN_WIDTH} head={<ConfirmedHead />}>
        {data.rows.length === 0 ? (
          <EmptyRow>Aún no hay pagos confirmados este mes.</EmptyRow>
        ) : (
          data.rows.map((r) => {
            const amount = r.amountReceived ?? r.amount;
            return (
              <Row key={r.id}>
                <Cell className={CONFIRMED_COLS.student}>
                  <PersonCell name={r.studentName} sub={r.studentDni} />
                </Cell>
                <Cell className={cn(CONFIRMED_COLS.course, "text-foreground text-[14px]")}>
                  <span className="truncate">{r.courseTitle}</span>
                </Cell>
                <Cell
                  className={cn(
                    CONFIRMED_COLS.amount,
                    "text-foreground font-mono text-[14px] font-medium",
                  )}
                >
                  {amount == null ? "—" : soles(amount)}
                </Cell>
                <Cell className={cn(CONFIRMED_COLS.method, "text-foreground text-[14px]")}>
                  <span className="truncate">{r.method}</span>
                </Cell>
                <Cell className={CONFIRMED_COLS.receipt}>
                  {r.receiptNumber ? (
                    <StatusBadge
                      tone="success"
                      label={`${r.receiptNumber}${r.confirmedAt ? ` · ${shortDate(r.confirmedAt)}` : ""}`}
                    />
                  ) : (
                    <StatusBadge tone="neutral" label="Sin recibo" />
                  )}
                </Cell>
                <Cell className={CONFIRMED_COLS.menu}>
                  {(r.receiptUrl || r.receiptNumber) && (
                    <RowMenu
                      label={`Acciones del pago de ${r.studentName}`}
                      items={[
                        ...(r.receiptNumber
                          ? [
                              {
                                label: "Descargar recibo",
                                href: `/api/recibos/${r.id}`,
                                external: true,
                              },
                            ]
                          : []),
                        ...(r.receiptUrl ? [{ label: "Ver comprobante", href: r.receiptUrl }] : []),
                      ]}
                    />
                  )}
                </Cell>
              </Row>
            );
          })
        )}
      </DataTable>
    </PanelGroup>
  );
}
