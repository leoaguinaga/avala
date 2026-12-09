import { redirect } from "next/navigation";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import {
  Eyebrow,
  LinkTabs,
  PageTitle,
  StatCard,
} from "@/features/teacher-panel/components/panel-ui";
import { PaymentsToConfirm } from "@/features/teacher-panel/components/payments-to-confirm";
import {
  ConfirmedGroup,
  ExpiredGroup,
  ObservedGroup,
  ReservationsGroup,
} from "@/features/teacher-panel/components/payment-lists";
import { paymentsTab, paymentsTabItems } from "@/features/teacher-panel/payments-tabs";
import { calendarDaysBetween, clock12, joinSpanish, soles, whenText } from "@/lib/panel-format";
import { isOrgAdmin } from "@/server/policies";
import {
  getPaymentsCounts,
  getToConfirmTab,
  listConfirmedPayments,
  listExpiredReservations,
  listObservedPayments,
  peekNextReceiptNumber,
} from "@/server/services/payments.service";

export const metadata = { title: "Pagos · Panel" };

/** «Una vence hoy a las 6:00 p. m.» / «La próxima vence mañana 9:14 a. m.». */
function nextExpiryText(next: Date | null, now: Date) {
  if (!next) return "Ninguna por ahora";
  return calendarDaysBetween(now, next) === 0
    ? `Una vence hoy a las ${clock12(next)}`
    : `La próxima vence ${whenText(next, now)}`;
}

/** P10–P13 · Pagos de la organización: por confirmar, observados, confirmados y vencidos. */
export default async function PagosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const { access } = await requirePanelAccess();
  // Solo la organización confirma pagos (plan 004 §1).
  if (!isOrgAdmin(access)) redirect("/panel");

  const tab = paymentsTab((await searchParams).estado);
  const now = new Date();
  const counts = await getPaymentsCounts(access, now);

  const header = (
    <>
      <div className="flex flex-col gap-1">
        <Eyebrow>Organización</Eyebrow>
        <PageTitle>Pagos</PageTitle>
      </div>
      <LinkTabs label="Estado de los pagos" items={paymentsTabItems(tab, (k) => counts[k])} />
    </>
  );

  if (tab === "observados") {
    const rows = await listObservedPayments(access);
    return (
      <>
        {header}
        <ObservedGroup rows={rows} now={now} />
      </>
    );
  }

  if (tab === "confirmados") {
    const data = await listConfirmedPayments(access, now);
    return (
      <>
        {header}
        <ConfirmedGroup data={data} />
      </>
    );
  }

  if (tab === "vencidos") {
    const rows = await listExpiredReservations(access, now);
    return (
      <>
        {header}
        <ExpiredGroup rows={rows} count={counts.vencidos} now={now} />
      </>
    );
  }

  const [data, nextReceipt] = await Promise.all([
    getToConfirmTab(access, now),
    peekNextReceiptNumber(access),
  ]);
  const p = data.payments;
  return (
    <>
      {header}
      <div className="flex flex-col gap-3 md:flex-row">
        <StatCard
          title="Por confirmar"
          value={p.count}
          foot={
            p.count > 0
              ? `${soles(p.total)}${p.methods.length > 0 ? ` en ${joinSpanish(p.methods)}` : ""}`
              : "Nada por confirmar"
          }
        />
        <StatCard
          title="Observados"
          value={counts.observados}
          foot={counts.observados > 0 ? "Esperando un nuevo comprobante" : "Ninguno"}
          href="/panel/pagos?estado=observados"
        />
        <StatCard
          title="Reservas por vencer"
          value={data.activeReservations}
          foot={nextExpiryText(data.nextExpiry, now)}
        />
      </div>

      <PaymentsToConfirm rows={p.rows} total={p.count} nextReceipt={nextReceipt} now={now} />
      <ReservationsGroup rows={data.reservations} count={data.reservationsCount} now={now} />
    </>
  );
}
