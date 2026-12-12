import "server-only";

import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { db } from "@/server/db";
import { loadOrgAccess } from "@/server/org-access";
import {
  AuthorizationError,
  isOrgAdmin,
  requireAuth,
  type SessionContext,
} from "@/server/policies";
import { orgInitials } from "@/lib/org-initials";
import { paymentMethodLabel } from "@/server/services/payments.service";
import { ReceiptDocument, type ReceiptProps } from "@/server/pdf/receipt-document";

/**
 * Recibo de pago en PDF (Figma 07 · P14). Lo descargan la organización (Pagos › Confirmados, ficha
 * del alumno) y el propio alumno. Solo existe para matrículas confirmadas con número de recibo.
 */

const LONG_DAY = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const TIME = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const time12 = (d: Date) =>
  TIME.format(d)
    .replace(/\s?a\.?\s?m\.?/i, " a. m.")
    .replace(/\s?p\.?\s?m\.?/i, " p. m.");

function prettyPhone(p: string | null) {
  if (!p) return null;
  const d = p.replace(/\D/g, "").replace(/^51(?=\d{9}$)/, "");
  return d.length === 9 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : p;
}

export async function getReceiptProps(
  session: SessionContext | null | undefined,
  enrollmentId: string,
): Promise<ReceiptProps> {
  const user = requireAuth(session);
  const e = await db.enrollment.findUnique({
    where: { id: enrollmentId },
    select: {
      id: true,
      userId: true,
      status: true,
      receiptNumber: true,
      activatedAt: true,
      paymentMethod: true,
      paymentOperationCode: true,
      paymentAmountReceived: true,
      user: { select: { name: true, email: true, documentType: true, documentNumber: true } },
      course: {
        select: {
          title: true,
          pricePen: true,
          organization: {
            select: {
              id: true,
              name: true,
              legalName: true,
              ruc: true,
              city: true,
              initials: true,
              accentColor: true,
              paymentsWhatsapp: true,
              contactPhone: true,
              bankName: true,
            },
          },
        },
      },
      group: { select: { name: true, pricePen: true } },
    },
  });
  if (!e) throw new AuthorizationError("Recibo no encontrado", 404);
  const org = e.course.organization;
  if (e.userId !== user.id) {
    const access = await loadOrgAccess(session, org.id);
    if (!isOrgAdmin(access)) throw new AuthorizationError("Recibo no encontrado", 404);
  }
  if (!e.receiptNumber || !e.activatedAt || (e.status !== "ACTIVE" && e.status !== "COMPLETED")) {
    throw new AuthorizationError("Este pago aún no tiene recibo", 404);
  }

  const confirm = await db.auditLog.findFirst({
    where: { action: "CONFIRM_PAYMENT", targetType: "Enrollment", targetId: e.id },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true, actor: { select: { name: true } } },
  });
  const amount = e.paymentAmountReceived ?? e.group?.pricePen ?? e.course.pricePen;
  const method = paymentMethodLabel(e.paymentMethod);
  const confirmedAt = confirm?.createdAt ?? e.activatedAt;

  return {
    number: e.receiptNumber,
    org: {
      name: org.legalName || org.name,
      initials: orgInitials(org.name, org.initials),
      accentColor: org.accentColor,
      line: [org.ruc ? `RUC ${org.ruc}` : null, org.city].filter(Boolean).join(" · "),
      whatsapp: prettyPhone(org.paymentsWhatsapp ?? org.contactPhone),
    },
    paidAt: LONG_DAY.format(e.activatedAt),
    studentName: e.user.name,
    document: e.user.documentNumber
      ? `${e.user.documentType === "CE" ? "CE" : "DNI"} ${e.user.documentNumber}`
      : "—",
    email: e.user.email,
    concept: ["Matrícula", e.course.title, e.group?.name].filter(Boolean).join(" · "),
    amount: amount != null ? `S/ ${Number(amount).toFixed(2)}` : "—",
    method: [
      e.paymentMethod === "TRANSFER" && org.bankName ? `${method} ${org.bankName}` : method,
      e.paymentOperationCode ? `op. ${e.paymentOperationCode}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    confirmedBy: `Confirmado${confirm?.actor.name ? ` por ${confirm.actor.name} (${org.name})` : ""} el ${LONG_DAY.format(confirmedAt)} a las ${time12(confirmedAt)}`,
  };
}

export async function renderReceiptPdf(props: ReceiptProps): Promise<Uint8Array> {
  const buffer = await renderToBuffer(
    React.createElement(ReceiptDocument, props) as Parameters<typeof renderToBuffer>[0],
  );
  return new Uint8Array(buffer);
}
