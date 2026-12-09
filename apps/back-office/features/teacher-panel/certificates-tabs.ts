import { Award, CircleCheck, X } from "lucide-react";
import type { TabItem } from "./components/panel-ui";

/** Pestañas de Certificados (P8): mismas en la página y en su skeleton. */
export type CertificatesTabKey = "por-emitir" | "emitidos" | "revocados";

const TABS: { key: CertificatesTabKey; label: string; icon: TabItem["icon"] }[] = [
  { key: "por-emitir", label: "Por emitir", icon: Award },
  { key: "emitidos", label: "Emitidos", icon: CircleCheck },
  { key: "revocados", label: "Revocados", icon: X },
];

export function certificatesTab(param: string | null | undefined): CertificatesTabKey {
  return TABS.some((t) => t.key === param) ? (param as CertificatesTabKey) : "por-emitir";
}

export function certificatesTabItems(
  active: CertificatesTabKey,
  count: (key: CertificatesTabKey) => React.ReactNode,
): TabItem[] {
  return TABS.map((t) => ({
    href: t.key === "por-emitir" ? "/panel/certificados" : `/panel/certificados?estado=${t.key}`,
    label: t.label,
    icon: t.icon,
    count: count(t.key),
    active: t.key === active,
  }));
}

/** «122 emitidos» / «1 revocado». */
export function issuedTitle(n: number, revoked: boolean) {
  const noun = revoked ? "revocado" : "emitido";
  return `${n} ${n === 1 ? noun : `${noun}s`}`;
}
