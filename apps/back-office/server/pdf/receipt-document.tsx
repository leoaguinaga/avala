import React from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { ensureFontsRegistered, getContrastFg } from "./certificate-c3-document";

/**
 * Recibo de pago (Figma 07 · P14): comprobante interno de la organización, A4 vertical. No es boleta
 * ni factura electrónica (lo dice el pie). Tokens del sistema en hex: tinta #1C1C1A, apagado #7B7975,
 * borde #E7E5E0, muted #F3F2EE, tarjeta #FBFAF8.
 */

export interface ReceiptProps {
  number: string;
  org: {
    name: string;
    initials: string;
    accentColor: string;
    /** «RUC 20601234567 · Lima» */
    line: string;
    whatsapp: string | null;
  };
  paidAt: string;
  studentName: string;
  document: string;
  email: string;
  concept: string;
  amount: string;
  method: string;
  /** «Confirmado por Lucía Paredes (Altura Segura SAC) el 8 de diciembre de 2026 a las 10:02 a. m.» */
  confirmedBy: string;
}

const INK = "#1C1C1A";
const MUTED = "#7B7975";
const BORDER = "#E7E5E0";
const SOFT = "#F3F2EE";

const s = StyleSheet.create({
  page: {
    backgroundColor: "#FBFAF8",
    fontFamily: "Geist",
    color: INK,
    paddingTop: 56,
    paddingHorizontal: 57,
    paddingBottom: 48,
    fontSize: 10.5,
  },
  head: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  brand: { flexDirection: "row", alignItems: "center", gap: 14 },
  logo: { width: 44, height: 44, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  logoText: { fontSize: 10, fontWeight: 500 },
  orgName: { fontSize: 11, fontWeight: 500 },
  orgLine: { fontSize: 10, color: MUTED, marginTop: 3 },
  numberLabel: { fontSize: 10, color: MUTED, textAlign: "right" },
  number: { fontSize: 24, fontWeight: 300, marginTop: 2, letterSpacing: -0.4 },
  rule: { height: 1, backgroundColor: BORDER, marginTop: 28, marginBottom: 28 },
  kv: { flexDirection: "row", marginBottom: 12 },
  k: { width: 172, color: MUTED, fontSize: 10.5 },
  v: { fontSize: 10.5, fontWeight: 500 },
  table: {
    marginTop: 20,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    overflow: "hidden",
  },
  th: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: SOFT,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: MUTED,
  },
  tr: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#FBFAF8",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  total: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: SOFT,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  totalAmount: { fontSize: 24, fontWeight: 300, letterSpacing: -0.4 },
  methodLabel: { marginTop: 28, color: MUTED },
  method: { marginTop: 6, fontWeight: 500 },
  confirmed: { marginTop: 8, fontSize: 8.5, color: MUTED },
  foot: {
    position: "absolute",
    left: 57,
    right: 57,
    bottom: 48,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingTop: 18,
    fontSize: 8.5,
    color: MUTED,
    lineHeight: 1.5,
  },
});

export function ReceiptDocument(p: ReceiptProps) {
  ensureFontsRegistered();
  const rows: [string, string][] = [
    ["Fecha de pago", p.paidAt],
    ["Recibido de", p.studentName],
    ["Documento", p.document],
    ["Correo", p.email],
  ];
  return (
    <Document title={`Recibo ${p.number} · ${p.org.name}`} author={p.org.name} creator="Avala">
      <Page size="A4" style={s.page}>
        <View style={s.head}>
          <View style={s.brand}>
            <View style={[s.logo, { backgroundColor: p.org.accentColor }]}>
              <Text style={[s.logoText, { color: getContrastFg(p.org.accentColor) }]}>
                {p.org.initials}
              </Text>
            </View>
            <View>
              <Text style={s.orgName}>{p.org.name}</Text>
              <Text style={s.orgLine}>{p.org.line}</Text>
            </View>
          </View>
          <View>
            <Text style={s.numberLabel}>Recibo de pago</Text>
            <Text style={s.number}>{p.number}</Text>
          </View>
        </View>

        <View style={s.rule} />

        {rows.map(([k, v]) => (
          <View key={k} style={s.kv}>
            <Text style={s.k}>{k}</Text>
            <Text style={s.v}>{v}</Text>
          </View>
        ))}

        <View style={s.table}>
          <View style={s.th}>
            <Text>Concepto</Text>
            <Text>Importe</Text>
          </View>
          <View style={s.tr}>
            <Text style={{ fontWeight: 500, maxWidth: 380 }}>{p.concept}</Text>
            <Text style={{ fontWeight: 500 }}>{p.amount}</Text>
          </View>
          <View style={s.total}>
            <Text style={{ fontWeight: 500 }}>Total pagado</Text>
            <Text style={s.totalAmount}>{p.amount}</Text>
          </View>
        </View>

        <Text style={s.methodLabel}>Forma de pago</Text>
        <Text style={s.method}>{p.method}</Text>
        <Text style={s.confirmed}>{p.confirmedBy}</Text>

        <View style={s.foot} fixed>
          <Text>
            Comprobante interno de {p.org.name} emitido con Avala. No reemplaza una boleta ni una
            factura electrónica.{p.org.whatsapp ? ` Consultas: WhatsApp ${p.org.whatsapp}.` : ""}
          </Text>
        </View>
      </Page>
    </Document>
  );
}
