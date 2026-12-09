/** Contenido va al docente del curso; pago y certificado, solo a la organización (plan 004 §2). */
export type TicketCategory = "CONTENT" | "PAYMENT" | "CERTIFICATE" | "OTHER";

export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  CONTENT: "Contenido del curso",
  PAYMENT: "Pago y matrícula",
  CERTIFICATE: "Certificado",
  OTHER: "Otro",
};

export interface TicketDto {
  id: string;
  subject: string;
  category: TicketCategory;
  message: string;
  status: "OPEN" | "CLOSED";
  createdAt: string;
  updatedAt: string;
}

export interface CreateTicketInput {
  subject: string;
  category: TicketCategory;
  message: string;
  /** Organización que atiende. Sin ella, la consulta va a Soporte de Avala. */
  organizationId?: string | null;
  courseId?: string | null;
}
