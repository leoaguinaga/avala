"use server";

import { actionErrorMessage } from "@/server/log";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getSession } from "@/server/auth";
import { confirmEnrollmentPayment } from "@/server/services/enrollment.service";

const confirmPaymentSchema = z.object({
  enrollmentId: z.string().min(1, "ID de matrícula requerido"),
  note: z.string().optional(),
});

export async function confirmPaymentAction(input: { enrollmentId: string; note?: string }) {
  const parsed = confirmPaymentSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Datos no válidos",
    };
  }

  try {
    const session = await getSession();
    if (!session) {
      return {
        success: false,
        error: "Debes iniciar sesión para confirmar pagos",
      };
    }

    const updated = await confirmEnrollmentPayment(
      session,
      parsed.data.enrollmentId,
      parsed.data.note,
    );

    revalidatePath("/aula/estudiantes");
    revalidatePath("/aula");

    return {
      success: true,
      enrollment: {
        id: updated.id,
        status: updated.status,
      },
      accessEmail: updated.accessEmail,
    };
  } catch (err: unknown) {
    const message = actionErrorMessage("catálogo", err, "No autorizado o error al confirmar pago");
    return {
      success: false,
      error: message,
    };
  }
}
