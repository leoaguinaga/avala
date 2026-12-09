/**
 * Astro Actions del sitio público. El navegador llama a estas acciones (mismo origen) y el servidor
 * de Astro las reenvía a /api/v1/public con la clave de servicio y la IP real del visitante.
 * Los esquemas de entrada son los mismos contratos que valida el Back-Office.
 */
import { ActionError, defineAction } from "astro:actions";
import {
  createEnrollmentResponse,
  demoRequestBody,
  demoRequestResponse,
  enrollmentToken,
  ME_API,
  meEnrollmentBody,
  receiptUploadBody,
  receiptUploadResponse,
  submitReceiptBody,
  submitReceiptResponse,
  type ApiErrorCode,
} from "@avala/contracts";
import { callApi, type ApiResult, clientIp } from "../lib/api";
import { sessionCookie } from "../lib/session";

type ActionCode = ConstructorParameters<typeof ActionError>[0]["code"];
const CODE: Partial<Record<ApiErrorCode, ActionCode>> = {
  bad_request: "BAD_REQUEST",
  unauthorized: "UNAUTHORIZED",
  forbidden: "FORBIDDEN",
  not_found: "NOT_FOUND",
  conflict: "CONFLICT",
  rate_limited: "TOO_MANY_REQUESTS",
};

/** Devuelve los datos o lanza un ActionError con el mensaje (ya en español) del Back-Office. */
function unwrap<T>(r: ApiResult<T>): T {
  if (r.ok) return r.data;
  throw new ActionError({ code: CODE[r.code] ?? "INTERNAL_SERVER_ERROR", message: r.message });
}

export const server = {
  /**
   * «Matricularme» con sesión: reserva el cupo a nombre de la cuenta del alumno (Fase 6). Los datos
   * personales ya están en su cuenta; aquí solo van el curso y el grupo.
   */
  enroll: defineAction({
    input: meEnrollmentBody,
    handler: async (input, ctx) => {
      const cookie = sessionCookie(ctx.request);
      if (!cookie) {
        throw new ActionError({
          code: "UNAUTHORIZED",
          message: "Ingresa a tu cuenta para matricularte.",
        });
      }
      return unwrap(
        await callApi("/enrollments", createEnrollmentResponse, {
          base: ME_API,
          method: "POST",
          body: input,
          cookie,
          clientIp: clientIp(ctx),
        }),
      );
    },
  }),

  /** URL firmada para subir la captura del comprobante directo al almacenamiento. */
  receiptUpload: defineAction({
    input: receiptUploadBody.extend({ token: enrollmentToken }),
    handler: async ({ token, ...body }, ctx) =>
      unwrap(
        await callApi(
          `/enrollments/${encodeURIComponent(token)}/receipt-upload`,
          receiptUploadResponse,
          { method: "POST", body, clientIp: clientIp(ctx) },
        ),
      ),
  }),

  /** Registra el comprobante (número de operación y/o captura). */
  submitReceipt: defineAction({
    input: submitReceiptBody.extend({ token: enrollmentToken }),
    handler: async ({ token, ...body }, ctx) =>
      unwrap(
        await callApi(`/enrollments/${encodeURIComponent(token)}/receipt`, submitReceiptResponse, {
          method: "POST",
          body,
          clientIp: clientIp(ctx),
        }),
      ),
  }),
  /** Solicitud de demo desde /para-organizaciones. */
  requestDemo: defineAction({
    input: demoRequestBody,
    handler: async (body, ctx) =>
      unwrap(
        await callApi("/demo-requests", demoRequestResponse, {
          method: "POST",
          body,
          clientIp: clientIp(ctx),
        }),
      ),
  }),
};
