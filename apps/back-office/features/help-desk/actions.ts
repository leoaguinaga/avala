"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/server/auth";
import { getActiveOrgAccess } from "@/server/org-access";
import { createTicket } from "@/server/services/ticket.service";
import { CreateTicketInput } from "./types";

export async function createTicketServerAction(input: CreateTicketInput) {
  try {
    const session = await getSession();
    // La organización no la elige el navegador: es la activa, si es miembro (si no, Soporte de Avala).
    const access = session ? await getActiveOrgAccess(session) : null;
    const ticket = await createTicket(session, {
      subject: input.subject,
      category: input.category,
      message: input.message,
      organizationId: access?.organizationId ?? null,
    });
    revalidatePath("/aula/mesa-de-ayuda");
    return { success: true, ticket };
  } catch (err: unknown) {
    const error = err as Error;
    return { success: false, error: error.message || "Error al registrar el ticket." };
  }
}
