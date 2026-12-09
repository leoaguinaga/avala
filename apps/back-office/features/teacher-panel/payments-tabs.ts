import { AlertTriangle, CircleCheck, Clock, Inbox } from "lucide-react";
import type { TabItem } from "./components/panel-ui";

/** Pestañas de Pagos (P10): mismas en la página y en su skeleton. */
export type PaymentsTabKey = "por-confirmar" | "observados" | "confirmados" | "vencidos";

const TABS: { key: PaymentsTabKey; label: string; icon: TabItem["icon"] }[] = [
  { key: "por-confirmar", label: "Por confirmar", icon: Inbox },
  { key: "observados", label: "Observados", icon: AlertTriangle },
  { key: "confirmados", label: "Confirmados", icon: CircleCheck },
  { key: "vencidos", label: "Vencidos", icon: Clock },
];

export function paymentsTab(param: string | null | undefined): PaymentsTabKey {
  return TABS.some((t) => t.key === param) ? (param as PaymentsTabKey) : "por-confirmar";
}

export function paymentsTabHref(key: PaymentsTabKey) {
  return key === "por-confirmar" ? "/panel/pagos" : `/panel/pagos?estado=${key}`;
}

/** `count(key)`: número o hueso. */
export function paymentsTabItems(
  active: PaymentsTabKey,
  count: (key: PaymentsTabKey) => React.ReactNode,
): TabItem[] {
  return TABS.map((t) => ({
    href: paymentsTabHref(t.key),
    label: t.label,
    icon: t.icon,
    count: count(t.key),
    active: t.key === active,
  }));
}
