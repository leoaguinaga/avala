"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/server/auth";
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
}) {
  try {
    const session = await getSession();
    const res = await requestCourseEnrollmentV2({
      ...input,
      currentUserId: session?.user?.id,
    });

    return {
      success: true,
      accessToken: res.accessToken,
      enrollmentId: res.enrollmentId,
    };
  } catch (err: unknown) {
    return {
      success: false,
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
