"use client";

import { createContext, useContext } from "react";

/**
 * Lo que el marco del panel ya sabe y los skeletons de navegación necesitan para ser 1:1 (CLAUDE.md):
 * qué Pendientes ve quien entra («org»: dueño o admin; «teacher») y cuántas filas tendrán sus tablas.
 * En la carga completa todavía no hay marco: vale `null` y se usa la versión del docente.
 */
export type PanelRole = "org" | "teacher";

export interface PanelHints {
  role: PanelRole;
  /** Pagos por confirmar (solo org). */
  payments: number;
  /** Entregas por calificar. */
  toGrade: number;
  /** Reservas sin comprobante (solo org). */
  reservations: number;
  /** Certificados por emitir, emitidos y revocados (solo org). */
  certificates: { toIssue: number; issued: number; revoked: number };
  /** Propietario y número de firmantes (Configuración). */
  isOwner: boolean;
  signers: number;
  accentColor: string;
  /** Equipo: miembros e invitaciones pendientes. */
  team: { members: number; invites: number };
}

const Ctx = createContext<PanelHints | null>(null);

export function PanelHintsProvider({
  hints,
  children,
}: {
  hints: PanelHints;
  children: React.ReactNode;
}) {
  return <Ctx value={hints}>{children}</Ctx>;
}

export function usePanelHints(): PanelHints | null {
  return useContext(Ctx);
}
