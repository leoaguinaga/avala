"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getSession } from "@/server/auth";
import { checkRateLimit } from "@/server/rate-limit";
import { lookupDni } from "@/server/services/identity.service";
import {
  observeEnrollmentPayment,
  requestCourseEnrollmentV2,
  submitEnrollmentPaymentReceipt,
} from "@/server/services/enrollment.service";
import type { PaymentMethodType } from "@/features/enrollment/types";

export async function requestEnrollmentV2Action(input: {
  courseId: string;
  fullName: string;
  documentNumber: string;
  email: string;
  phone: string;
  acceptedTerms: boolean;
  documentType?: "DNI" | "CE";
  groupId?: string | null;
}) {
  try {
    const h = await headers();
    const ip =
      h.get("cf-connecting-ip")?.trim() ||
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      h.get("x-real-ip") ||
      "unknown";
    if (!checkRateLimit(`enroll:${ip}`, 10, 10 * 60_000).allowed) {
      return {
        success: false as const,
        error: "Hiciste muchos intentos seguidos. Espera unos minutos y vuelve a intentarlo.",
      };
    }

    // Con DNI, el nombre del certificado sale de RENIEC (consultado aquí, no en el navegador).
    let fullName = input.fullName;
    if (input.documentType !== "CE") {
      const id = await lookupDni(input.documentNumber);
      if (id.ok) fullName = id.identity.fullName;
    }

    const session = await getSession();
    const res = await requestCourseEnrollmentV2({
      ...input,
      fullName,
      currentUserId: session?.user?.id,
    });

    return {
      success: true as const,
      accessToken: res.accessToken,
      enrollmentId: res.enrollmentId,
      status: res.status,
      reservedUntilIso: res.reservedUntilIso,
    };
  } catch (err: unknown) {
    return {
      success: false as const,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo registrar tu solicitud de matrícula.",
    };
  }
}

export async function submitPaymentReceiptAction(input: {
  accessToken: string;
  method: PaymentMethodType;
  operationCode?: string;
  receiptUrl?: string;
}) {
  try {
    const res = await submitEnrollmentPaymentReceipt(input);
    revalidatePath(`/m/${input.accessToken}`);
    return {
      success: true,
      status: res.status,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo enviar tu comprobante de pago.",
    };
  }
}

export async function observeEnrollmentPaymentAction(input: {
  enrollmentId: string;
  reason: string;
  amountReceivedPen?: number;
}) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return {
        success: false,
        error: "Debes iniciar sesión para observar una matrícula.",
      };
    }

    const res = await observeEnrollmentPayment(session, input);
    return {
      success: true,
      status: res.status,
      observedReason: res.observedReason,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo registrar la observación.",
    };
  }
}
