import "server-only";

import { db } from "@/server/db";
import { assertOrgAdmin, type OrgAccess } from "@/server/policies";
import { privateMediaUrl } from "@/server/services/storage.service";
import { maskedDni, startOfLimaMonth } from "@/lib/panel-format";

/**
 * Lecturas de Pagos para la organización (plan 004 §4, Figma 07 · P10–P13). Solo OWNER/ADMIN.
 * Estados: por confirmar (comprobante enviado), observados, confirmados (con recibo interno) y
 * vencidos (reserva de 48 h sin comprobante que ya pasó; la organización puede extenderla).
 */

export type PaymentsTab = "por-confirmar" | "observados" | "confirmados" | "vencidos";
export const PAYMENTS_TABS: PaymentsTab[] = [
  "por-confirmar",
  "observados",
  "confirmados",
  "vencidos",
];

/** Filas que se listan por tabla (Pendientes y la pestaña Por confirmar). */
export const PAYMENTS_TAKE = 8;
/** Filas de Observados, Confirmados y Vencidos. */
export const LIST_TAKE = 50;

// -----------------------------------------------------------------------------
// Filtros
// -----------------------------------------------------------------------------

const orgCourse = (access: OrgAccess) => ({ course: { organizationId: access.organizationId } });

/** Pagos que el alumno ya envió (método, operación o captura) y esperan a la organización. */
export function paymentsToConfirmWhere(access: OrgAccess) {
  return { ...orgCourse(access), status: "PENDING" as const, paymentSubmittedAt: { not: null } };
}

export function observedWhere(access: OrgAccess) {
  return { ...orgCourse(access), status: "OBSERVED" as const };
}

/** Reservas sin comprobante. `expired`: ya vencidas; si no, aún vigentes (o sin fecha). */
export function reservationsWhere(access: OrgAccess, now: Date, expired: boolean) {
  return {
    ...orgCourse(access),
    status: "PENDING" as const,
    paymentSubmittedAt: null,
    ...(expired
      ? { reservedUntil: { lt: now } }
      : { OR: [{ reservedUntil: null }, { reservedUntil: { gte: now } }] }),
  };
}

/** Confirmados del mes en curso (Lima): los que tienen recibo. */
export function confirmedWhere(access: OrgAccess, now: Date) {
  return {
    ...orgCourse(access),
    status: { in: ["ACTIVE" as const, "COMPLETED" as const] },
    activatedAt: { gte: startOfLimaMonth(now) },
  };
}

// -----------------------------------------------------------------------------
// Filas
// -----------------------------------------------------------------------------

const METHOD_LABEL: Record<string, string> = {
  YAPE: "Yape",
  PLIN: "Plin",
  TRANSFER: "Transferencia",
};

export function paymentMethodLabel(method: string | null): string {
  if (!method) return "Sin método";
  return METHOD_LABEL[method] ?? method;
}

interface OrgPaymentData {
  yapeNumber: string | null;
  plinNumber: string | null;
  bankName: string | null;
}

/** «Transferencia BCP», o el método a secas. */
function methodName(method: string | null, org: OrgPaymentData | null) {
  const label = paymentMethodLabel(method);
  return method === "TRANSFER" && org?.bankName ? `${label} ${org.bankName}` : label;
}

/** «Yape a 987 654 321» (P11): a dónde debió llegar el pago. */
function methodDestination(method: string | null, org: OrgPaymentData | null) {
  const label = methodName(method, org);
  const to = method === "YAPE" ? org?.yapeNumber : method === "PLIN" ? org?.plinNumber : null;
  return to ? `${label} a ${to}` : label;
}

const paymentSelect = {
  id: true,
  paymentMethod: true,
  paymentOperationCode: true,
  paymentReceiptKey: true,
  paymentSubmittedAt: true,
  paymentAmountReceived: true,
  reservedUntil: true,
  observedReason: true,
  receiptNumber: true,
  activatedAt: true,
  updatedAt: true,
  user: { select: { name: true, documentType: true, documentNumber: true } },
  course: { select: { title: true, pricePen: true } },
  group: { select: { name: true, pricePen: true } },
} as const;

type PaymentRecord = Awaited<
  ReturnType<typeof db.enrollment.findMany<{ select: typeof paymentSelect }>>
>[number];

export interface PaymentRow {
  id: string;
  studentName: string;
  studentDni: string;
  courseTitle: string;
  /** «Trabajo seguro en altura · N1 · Grupo enero» (P11). */
  courseDetail: string;
  /** Precio del grupo o, si el grupo no fija uno, del curso. */
  amount: number | null;
  amountReceived: number | null;
  /** «Yape · op. 04582193», «Transferencia BCP · captura». */
  method: string;
  /** «Yape a 987 654 321». */
  destination: string;
  operation: string | null;
  receiptUrl: string | null;
  submittedAt: Date | null;
  reservedUntil: Date | null;
  observedReason: string | null;
  receiptNumber: string | null;
  confirmedAt: Date | null;
  updatedAt: Date;
}

/** El comprobante está en el bucket privado: se firma aquí, ya comprobado que es admin de la org. */
async function toRows(records: PaymentRecord[], org: OrgPaymentData | null): Promise<PaymentRow[]> {
  return Promise.all(
    records.map(async (p) =>
      toRow(p, org, p.paymentReceiptKey ? await privateMediaUrl(p.paymentReceiptKey) : null),
    ),
  );
}

function toRow(
  p: PaymentRecord,
  org: OrgPaymentData | null,
  receiptUrl: string | null,
): PaymentRow {
  const price = p.group?.pricePen ?? p.course.pricePen;
  const name = methodName(p.paymentMethod, org);
  const method = p.paymentOperationCode
    ? `${name} · op. ${p.paymentOperationCode}`
    : p.paymentReceiptKey
      ? `${name} · captura`
      : name;
  return {
    id: p.id,
    studentName: p.user.name,
    studentDni: maskedDni(p.user.documentType, p.user.documentNumber),
    courseTitle: p.course.title,
    courseDetail: p.group?.name ? `${p.course.title} · ${p.group.name}` : p.course.title,
    amount: price == null ? null : Number(price),
    amountReceived: p.paymentAmountReceived == null ? null : Number(p.paymentAmountReceived),
    method,
    destination: methodDestination(p.paymentMethod, org),
    operation: p.paymentOperationCode,
    receiptUrl,
    submittedAt: p.paymentSubmittedAt,
    reservedUntil: p.reservedUntil,
    observedReason: p.observedReason,
    receiptNumber: p.receiptNumber,
    confirmedAt: p.activatedAt,
    updatedAt: p.updatedAt,
  };
}

async function orgPaymentData(access: OrgAccess): Promise<OrgPaymentData | null> {
  return db.organization.findUnique({
    where: { id: access.organizationId },
    select: { yapeNumber: true, plinNumber: true, bankName: true },
  });
}

// -----------------------------------------------------------------------------
// Por confirmar (también lo usa Pendientes)
// -----------------------------------------------------------------------------

export interface ToConfirmSummary {
  rows: PaymentRow[];
  count: number;
  total: number;
  /** «Yape, Plin y transferencia», en el orden en que llegaron. */
  methods: string[];
}

export async function getPaymentsToConfirm(access: OrgAccess): Promise<ToConfirmSummary> {
  assertOrgAdmin(access);
  const where = paymentsToConfirmWhere(access);
  const [org, rows, all] = await Promise.all([
    orgPaymentData(access),
    db.enrollment.findMany({
      where,
      orderBy: { paymentSubmittedAt: "asc" },
      take: PAYMENTS_TAKE,
      select: paymentSelect,
    }),
    // Para el total y los métodos de la tarjeta: solo montos y método, de todos.
    db.enrollment.findMany({
      where,
      orderBy: { paymentSubmittedAt: "asc" },
      select: {
        paymentMethod: true,
        course: { select: { pricePen: true } },
        group: { select: { pricePen: true } },
      },
    }),
  ]);

  const methods: string[] = [];
  for (const p of all) {
    const label = paymentMethodLabel(p.paymentMethod);
    if (p.paymentMethod && !methods.includes(label)) methods.push(label);
  }
  return {
    rows: await toRows(rows, org),
    count: all.length,
    total: all.reduce((sum, p) => sum + Number(p.group?.pricePen ?? p.course.pricePen ?? 0), 0),
    methods,
  };
}

// -----------------------------------------------------------------------------
// P10 · Pestañas
// -----------------------------------------------------------------------------

export type PaymentsCounts = Record<PaymentsTab, number>;

export async function getPaymentsCounts(access: OrgAccess, now: Date): Promise<PaymentsCounts> {
  assertOrgAdmin(access);
  const [toConfirm, observed, confirmed, expired] = await Promise.all([
    db.enrollment.count({ where: paymentsToConfirmWhere(access) }),
    db.enrollment.count({ where: observedWhere(access) }),
    db.enrollment.count({ where: confirmedWhere(access, now) }),
    db.enrollment.count({ where: reservationsWhere(access, now, true) }),
  ]);
  return {
    "por-confirmar": toConfirm,
    observados: observed,
    confirmados: confirmed,
    vencidos: expired,
  };
}

export interface ReservationRow {
  id: string;
  studentName: string;
  studentDni: string;
  courseTitle: string;
  reservedUntil: Date | null;
  expired: boolean;
}

export interface ToConfirmTabData {
  payments: ToConfirmSummary;
  /** Reservas sin comprobante: primero las vigentes (la que vence antes arriba), luego las vencidas. */
  reservations: ReservationRow[];
  reservationsCount: number;
  /** Vigentes: la tarjeta «Reservas por vencer». */
  activeReservations: number;
  nextExpiry: Date | null;
}

const reservationSelect = {
  id: true,
  reservedUntil: true,
  user: { select: { name: true, documentType: true, documentNumber: true } },
  course: { select: { title: true } },
} as const;

export async function getToConfirmTab(access: OrgAccess, now: Date): Promise<ToConfirmTabData> {
  assertOrgAdmin(access);
  const [payments, active, expired, activeCount, expiredCount] = await Promise.all([
    getPaymentsToConfirm(access),
    db.enrollment.findMany({
      where: reservationsWhere(access, now, false),
      orderBy: { reservedUntil: "asc" },
      take: PAYMENTS_TAKE,
      select: reservationSelect,
    }),
    db.enrollment.findMany({
      where: reservationsWhere(access, now, true),
      orderBy: { reservedUntil: "desc" },
      take: PAYMENTS_TAKE,
      select: reservationSelect,
    }),
    db.enrollment.count({ where: reservationsWhere(access, now, false) }),
    db.enrollment.count({ where: reservationsWhere(access, now, true) }),
  ]);

  const toReservation = (r: (typeof active)[number], isExpired: boolean): ReservationRow => ({
    id: r.id,
    studentName: r.user.name,
    studentDni: maskedDni(r.user.documentType, r.user.documentNumber),
    courseTitle: r.course.title,
    reservedUntil: r.reservedUntil,
    expired: isExpired,
  });

  return {
    payments,
    reservations: [
      ...active.map((r) => toReservation(r, false)),
      ...expired.map((r) => toReservation(r, true)),
    ].slice(0, PAYMENTS_TAKE),
    reservationsCount: activeCount + expiredCount,
    activeReservations: activeCount,
    nextExpiry: active.find((r) => r.reservedUntil)?.reservedUntil ?? null,
  };
}

// -----------------------------------------------------------------------------
// Observados, confirmados y vencidos
// -----------------------------------------------------------------------------

export async function listObservedPayments(access: OrgAccess): Promise<PaymentRow[]> {
  assertOrgAdmin(access);
  const [org, rows] = await Promise.all([
    orgPaymentData(access),
    db.enrollment.findMany({
      where: observedWhere(access),
      orderBy: { updatedAt: "desc" },
      take: LIST_TAKE,
      select: paymentSelect,
    }),
  ]);
  return toRows(rows, org);
}

export interface ConfirmedTabData {
  rows: PaymentRow[];
  count: number;
  total: number;
  monthStart: Date;
}

export async function listConfirmedPayments(
  access: OrgAccess,
  now: Date,
): Promise<ConfirmedTabData> {
  assertOrgAdmin(access);
  const where = confirmedWhere(access, now);
  const [org, rows, all] = await Promise.all([
    orgPaymentData(access),
    db.enrollment.findMany({
      where,
      orderBy: { activatedAt: "desc" },
      take: LIST_TAKE,
      select: paymentSelect,
    }),
    db.enrollment.findMany({
      where,
      select: {
        paymentAmountReceived: true,
        course: { select: { pricePen: true } },
        group: { select: { pricePen: true } },
      },
    }),
  ]);
  return {
    rows: await toRows(rows, org),
    count: all.length,
    total: all.reduce(
      (sum, p) =>
        sum + Number(p.paymentAmountReceived ?? p.group?.pricePen ?? p.course.pricePen ?? 0),
      0,
    ),
    monthStart: startOfLimaMonth(now),
  };
}

export async function listExpiredReservations(
  access: OrgAccess,
  now: Date,
): Promise<ReservationRow[]> {
  assertOrgAdmin(access);
  const rows = await db.enrollment.findMany({
    where: reservationsWhere(access, now, true),
    orderBy: { reservedUntil: "desc" },
    take: LIST_TAKE,
    select: reservationSelect,
  });
  return rows.map((r) => ({
    id: r.id,
    studentName: r.user.name,
    studentDni: maskedDni(r.user.documentType, r.user.documentNumber),
    courseTitle: r.course.title,
    reservedUntil: r.reservedUntil,
    expired: true,
  }));
}

/** Número que llevará el próximo recibo (P11: «le enviamos por correo el recibo R-000143»). */
export async function peekNextReceiptNumber(access: OrgAccess): Promise<string> {
  const last = await db.enrollment.findFirst({
    where: { ...orgCourse(access), receiptNumber: { startsWith: "R-" } },
    orderBy: { receiptNumber: "desc" },
    select: { receiptNumber: true },
  });
  const n = last?.receiptNumber ? Number.parseInt(last.receiptNumber.slice(2), 10) || 0 : 0;
  return `R-${String(n + 1).padStart(6, "0")}`;
}
